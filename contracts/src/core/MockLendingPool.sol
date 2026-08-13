// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { GuardianTypes } from "./GuardianTypes.sol";
import { IPositionSource } from "../interfaces/IPositionSource.sol";
import { FtsoPriceOracle } from "../oracle/FtsoPriceOracle.sol";

/// @title MockLendingPool
/// @notice A single-collateral / single-debt lending position, scoped deliberately
/// (per the hackathon-safe-scope guidance) to one protocol flow instead of integrating a
/// live money market. It implements IPositionSource so PositionAdapter and the watcher
/// consume it exactly like they would a real protocol (e.g. Kinetic Market on Flare).
///
/// Custody model: the ExecutionRouter ("guardian") can only ever move funds a user has
/// pre-deposited into their own rescue reserves, or rebalance collateral that is already
/// locked inside that user's own position. It can never pull arbitrary funds from a
/// user's wallet — every rescue action is bounded by what the user pre-authorized.
contract MockLendingPool is IPositionSource, Ownable {
    using SafeERC20 for IERC20;

    struct Position {
        uint256 collateral; // locked collateral, 18dp
        uint256 debt; // outstanding debt, 18dp
        uint256 debtReserve; // pre-funded debt-token reserve, spendable only by the guardian
        uint256 collateralReserve; // pre-funded collateral-token reserve, spendable only by the guardian
        bool open;
    }

    IERC20 public immutable collateralTokenAsset;
    IERC20 public immutable debtTokenAsset;
    uint256 public immutable liquidationThresholdBpsValue; // e.g. 8000 = 80%
    uint256 public constant MIN_HEALTH_FACTOR_FOR_BORROW = 1.05e18;

    FtsoPriceOracle public priceOracle;
    uint256 public manualPriceWad; // fallback / demo price if no oracle wired
    bool public useOracle;

    address public guardian; // ExecutionRouter, authorized to run rescue actions

    mapping(address => Position) public positions;

    event CollateralDeposited(address indexed user, uint256 amount);
    event CollateralWithdrawn(address indexed user, uint256 amount);
    event Borrowed(address indexed user, uint256 amount);
    event Repaid(address indexed user, uint256 amount, bool byGuardian);
    event ReserveDeposited(address indexed user, bool isDebtReserve, uint256 amount);
    event ReserveWithdrawn(address indexed user, bool isDebtReserve, uint256 amount);
    event PriceUpdated(uint256 priceWad, bool fromOracle);
    event GuardianSet(address indexed guardian);
    event GuardianRescueApplied(
        address indexed user,
        GuardianTypes.ActionType action,
        uint256 amount,
        uint256 healthFactorAfterWad
    );

    modifier onlyGuardian() {
        require(msg.sender == guardian, "MockLendingPool: not guardian");
        _;
    }

    constructor(
        IERC20 _collateralToken,
        IERC20 _debtToken,
        uint256 _liquidationThresholdBps,
        uint256 _initialPriceWad,
        address initialOwner
    ) Ownable(initialOwner) {
        collateralTokenAsset = _collateralToken;
        debtTokenAsset = _debtToken;
        liquidationThresholdBpsValue = _liquidationThresholdBps;
        manualPriceWad = _initialPriceWad;
    }

    // ---------------------------------------------------------------------
    // Admin
    // ---------------------------------------------------------------------

    function setGuardian(address _guardian) external onlyOwner {
        guardian = _guardian;
        emit GuardianSet(_guardian);
    }

    function setPriceOracle(FtsoPriceOracle _oracle, bool _useOracle) external onlyOwner {
        priceOracle = _oracle;
        useOracle = _useOracle;
    }

    function setManualPrice(uint256 priceWad) external onlyOwner {
        manualPriceWad = priceWad;
        emit PriceUpdated(priceWad, false);
    }

    /// @notice Pulls the cached FTSOv2 (or demo-override) price from the oracle and stores
    /// it as the pool's pricing reference for this block.
    function syncPriceFromOracle() external {
        require(useOracle && address(priceOracle) != address(0), "MockLendingPool: oracle not set");
        (uint256 priceWad, , ) = priceOracle.latestPrice();
        require(priceWad > 0, "MockLendingPool: stale/zero oracle price");
        manualPriceWad = priceWad;
        emit PriceUpdated(priceWad, true);
    }

    function currentPriceWad() public view returns (uint256) {
        return manualPriceWad;
    }

    // ---------------------------------------------------------------------
    // User self-service
    // ---------------------------------------------------------------------

    function depositCollateral(uint256 amount) external {
        require(amount > 0, "MockLendingPool: zero amount");
        positions[msg.sender].collateral += amount;
        positions[msg.sender].open = true;
        collateralTokenAsset.safeTransferFrom(msg.sender, address(this), amount);
        emit CollateralDeposited(msg.sender, amount);
    }

    function withdrawCollateral(uint256 amount) external {
        Position storage pos = positions[msg.sender];
        require(amount > 0 && amount <= pos.collateral, "MockLendingPool: bad amount");
        pos.collateral -= amount;
        _requireHealthy(msg.sender);
        collateralTokenAsset.safeTransfer(msg.sender, amount);
        emit CollateralWithdrawn(msg.sender, amount);
    }

    function borrow(uint256 amount) external {
        require(amount > 0, "MockLendingPool: zero amount");
        Position storage pos = positions[msg.sender];
        pos.debt += amount;
        require(_healthFactor(msg.sender) >= MIN_HEALTH_FACTOR_FOR_BORROW, "MockLendingPool: unsafe borrow");
        debtTokenAsset.safeTransfer(msg.sender, amount);
        emit Borrowed(msg.sender, amount);
    }

    function repay(uint256 amount) external {
        Position storage pos = positions[msg.sender];
        uint256 applied = amount > pos.debt ? pos.debt : amount;
        require(applied > 0, "MockLendingPool: nothing to repay");
        pos.debt -= applied;
        debtTokenAsset.safeTransferFrom(msg.sender, address(this), applied);
        emit Repaid(msg.sender, applied, false);
    }

    /// @notice Pre-fund the emergency reserve the guardian is allowed to draw from for
    /// REPAY_DEBT rescues. This is what the pitch means by "repay 20% debt from reserves".
    function depositDebtReserve(uint256 amount) external {
        require(amount > 0, "MockLendingPool: zero amount");
        positions[msg.sender].debtReserve += amount;
        debtTokenAsset.safeTransferFrom(msg.sender, address(this), amount);
        emit ReserveDeposited(msg.sender, true, amount);
    }

    function withdrawDebtReserve(uint256 amount) external {
        Position storage pos = positions[msg.sender];
        require(amount > 0 && amount <= pos.debtReserve, "MockLendingPool: bad amount");
        pos.debtReserve -= amount;
        debtTokenAsset.safeTransfer(msg.sender, amount);
        emit ReserveWithdrawn(msg.sender, true, amount);
    }

    function depositCollateralReserve(uint256 amount) external {
        require(amount > 0, "MockLendingPool: zero amount");
        positions[msg.sender].collateralReserve += amount;
        collateralTokenAsset.safeTransferFrom(msg.sender, address(this), amount);
        emit ReserveDeposited(msg.sender, false, amount);
    }

    function withdrawCollateralReserve(uint256 amount) external {
        Position storage pos = positions[msg.sender];
        require(amount > 0 && amount <= pos.collateralReserve, "MockLendingPool: bad amount");
        pos.collateralReserve -= amount;
        collateralTokenAsset.safeTransfer(msg.sender, amount);
        emit ReserveWithdrawn(msg.sender, false, amount);
    }

    // ---------------------------------------------------------------------
    // Guardian-only rescue actions (called by ExecutionRouter after TEE approval)
    // ---------------------------------------------------------------------

    function guardianRepayFromReserve(address user, uint256 amount) external onlyGuardian returns (uint256 hfAfter) {
        Position storage pos = positions[user];
        uint256 applied = amount > pos.debt ? pos.debt : amount;
        require(applied > 0 && applied <= pos.debtReserve, "MockLendingPool: reserve insufficient");
        pos.debtReserve -= applied;
        pos.debt -= applied;
        hfAfter = _healthFactor(user);
        emit Repaid(user, applied, true);
        emit GuardianRescueApplied(user, GuardianTypes.ActionType.REPAY_DEBT, applied, hfAfter);
    }

    function guardianAddCollateralFromReserve(
        address user,
        uint256 amount
    ) external onlyGuardian returns (uint256 hfAfter) {
        Position storage pos = positions[user];
        require(amount > 0 && amount <= pos.collateralReserve, "MockLendingPool: reserve insufficient");
        pos.collateralReserve -= amount;
        pos.collateral += amount;
        hfAfter = _healthFactor(user);
        emit GuardianRescueApplied(user, GuardianTypes.ActionType.ADD_COLLATERAL, amount, hfAfter);
    }

    /// @notice Sells `collateralAmount` of the user's locked collateral at the current
    /// price (minus `slippageBps`), applying the proceeds to reduce debt. Any proceeds
    /// beyond outstanding debt are credited to the user's debt reserve rather than lost.
    function guardianDeleverage(
        address user,
        uint256 collateralAmount,
        uint16 slippageBps
    ) external onlyGuardian returns (uint256 hfAfter) {
        Position storage pos = positions[user];
        require(collateralAmount > 0 && collateralAmount <= pos.collateral, "MockLendingPool: bad amount");
        pos.collateral -= collateralAmount;

        uint256 proceeds = _sellCollateral(collateralAmount, slippageBps);
        uint256 debtRepaid = proceeds > pos.debt ? pos.debt : proceeds;
        pos.debt -= debtRepaid;
        if (proceeds > debtRepaid) {
            pos.debtReserve += (proceeds - debtRepaid);
        }

        hfAfter = _healthFactor(user);
        emit GuardianRescueApplied(user, GuardianTypes.ActionType.PARTIAL_DELEVERAGE, collateralAmount, hfAfter);
    }

    /// @notice Closes the position into the safest available route: sells all remaining
    /// collateral, clears as much debt as possible, and credits any surplus to the user's
    /// debt reserve for withdrawal.
    function guardianSafeUnwind(address user, uint16 slippageBps) external onlyGuardian returns (uint256 hfAfter) {
        Position storage pos = positions[user];
        uint256 collateralAmount = pos.collateral;
        require(collateralAmount > 0, "MockLendingPool: nothing to unwind");
        pos.collateral = 0;

        uint256 proceeds = _sellCollateral(collateralAmount, slippageBps);
        uint256 debtRepaid = proceeds > pos.debt ? pos.debt : proceeds;
        pos.debt -= debtRepaid;
        if (proceeds > debtRepaid) {
            pos.debtReserve += (proceeds - debtRepaid);
        }
        if (pos.debt == 0) {
            pos.open = false;
        }

        hfAfter = pos.debt == 0 ? type(uint256).max : _healthFactor(user);
        emit GuardianRescueApplied(user, GuardianTypes.ActionType.SAFE_UNWIND, collateralAmount, hfAfter);
    }

    // ---------------------------------------------------------------------
    // Views (IPositionSource)
    // ---------------------------------------------------------------------

    function getPosition(address user) external view override returns (GuardianTypes.PositionView memory) {
        Position storage pos = positions[user];
        uint256 price = currentPriceWad();
        uint256 collateralValue = (pos.collateral * price) / GuardianTypes.WAD;
        uint256 debtValue = pos.debt;

        uint256 hf = _healthFactor(user);
        uint256 ltv = collateralValue == 0 ? 0 : (debtValue * GuardianTypes.BPS_DENOMINATOR) / collateralValue;

        return
            GuardianTypes.PositionView({
                user: user,
                collateralAmount: pos.collateral,
                debtAmount: pos.debt,
                collateralPriceWad: price,
                collateralValueWad: collateralValue,
                debtValueWad: debtValue,
                liquidationThresholdBps: liquidationThresholdBpsValue,
                healthFactorWad: hf,
                ltvBps: ltv
            });
    }

    function liquidationThresholdBps() external view override returns (uint256) {
        return liquidationThresholdBpsValue;
    }

    function collateralToken() external view override returns (address) {
        return address(collateralTokenAsset);
    }

    function debtToken() external view override returns (address) {
        return address(debtTokenAsset);
    }

    function reserves(address user) external view returns (uint256 debtReserve, uint256 collateralReserve) {
        Position storage pos = positions[user];
        return (pos.debtReserve, pos.collateralReserve);
    }

    // ---------------------------------------------------------------------
    // Internal
    // ---------------------------------------------------------------------

    function _healthFactor(address user) internal view returns (uint256) {
        Position storage pos = positions[user];
        if (pos.debt == 0) return type(uint256).max;
        uint256 price = currentPriceWad();
        uint256 collateralValue = (pos.collateral * price) / GuardianTypes.WAD;
        // HF = collateralValue * liqThresholdBps / BPS / debtValue, scaled to WAD
        return
            (collateralValue * liquidationThresholdBpsValue * GuardianTypes.WAD) /
            (GuardianTypes.BPS_DENOMINATOR * pos.debt);
    }

    function _requireHealthy(address user) internal view {
        uint256 hf = _healthFactor(user);
        require(hf >= MIN_HEALTH_FACTOR_FOR_BORROW || positions[user].debt == 0, "MockLendingPool: unsafe");
    }

    function _sellCollateral(uint256 collateralAmount, uint16 slippageBps) internal view returns (uint256 proceeds) {
        require(slippageBps <= GuardianTypes.BPS_DENOMINATOR, "MockLendingPool: bad slippage");
        uint256 price = currentPriceWad();
        uint256 grossValue = (collateralAmount * price) / GuardianTypes.WAD;
        proceeds = (grossValue * (GuardianTypes.BPS_DENOMINATOR - slippageBps)) / GuardianTypes.BPS_DENOMINATOR;
    }
}
