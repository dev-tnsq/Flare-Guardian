// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { GuardianTypes } from "./GuardianTypes.sol";
import { IPositionSource } from "../interfaces/IPositionSource.sol";

/// @title PositionAdapter
/// @notice Single lookup point the watcher and frontend use to read normalized position
/// state, independent of which underlying protocol a market is backed by. Today every
/// market key resolves to MockLendingPool; wiring a real protocol (e.g. Kinetic Market)
/// later only requires deploying a new IPositionSource-conformant adapter and registering
/// it here — nothing upstream (watcher, TEE engine, frontend) has to change.
contract PositionAdapter is Ownable {
    struct Market {
        IPositionSource source;
        string label; // e.g. "FXRP/USDx Kinetic-style market"
        bool enabled;
    }

    mapping(bytes32 => Market) public markets;
    bytes32[] public marketKeys;

    event MarketRegistered(bytes32 indexed key, address indexed source, string label);
    event MarketEnabled(bytes32 indexed key, bool enabled);

    constructor(address initialOwner) Ownable(initialOwner) {}

    function registerMarket(bytes32 key, IPositionSource source, string calldata label) external onlyOwner {
        if (address(markets[key].source) == address(0)) {
            marketKeys.push(key);
        }
        markets[key] = Market({ source: source, label: label, enabled: true });
        emit MarketRegistered(key, address(source), label);
    }

    function setMarketEnabled(bytes32 key, bool enabled) external onlyOwner {
        require(address(markets[key].source) != address(0), "PositionAdapter: unknown market");
        markets[key].enabled = enabled;
        emit MarketEnabled(key, enabled);
    }

    function getPosition(bytes32 marketKey, address user) external view returns (GuardianTypes.PositionView memory) {
        Market memory m = markets[marketKey];
        require(address(m.source) != address(0) && m.enabled, "PositionAdapter: market not active");
        return m.source.getPosition(user);
    }

    /// @notice Liquidation distance in basis points of health factor above 1.0 (WAD).
    /// Returns 0 if already at/under the liquidation boundary; type(uint256).max if no debt.
    function liquidationDistanceWad(bytes32 marketKey, address user) external view returns (uint256) {
        GuardianTypes.PositionView memory p = markets[marketKey].source.getPosition(user);
        if (p.healthFactorWad == type(uint256).max) return type(uint256).max;
        if (p.healthFactorWad <= GuardianTypes.WAD) return 0;
        return p.healthFactorWad - GuardianTypes.WAD;
    }

    function allMarketKeys() external view returns (bytes32[] memory) {
        return marketKeys;
    }
}
