// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { Test } from "forge-std/Test.sol";
import { MockERC20 } from "../src/tokens/MockERC20.sol";
import { MockLendingPool } from "../src/core/MockLendingPool.sol";
import { GuardianTypes } from "../src/core/GuardianTypes.sol";

contract MockLendingPoolTest is Test {
    MockERC20 collateral;
    MockERC20 debt;
    MockLendingPool pool;

    address owner = makeAddr("owner");
    address alice = makeAddr("alice");
    address guardian = makeAddr("guardian");

    uint256 constant PRICE = 3e18; // 1 collateral token = $3
    uint256 constant LIQ_THRESHOLD_BPS = 8000; // 80%

    function setUp() public {
        vm.startPrank(owner);
        collateral = new MockERC20("Mock FXRP", "mFXRP", 18, 1_000e18, owner);
        debt = new MockERC20("Mock USDx", "mUSDx", 18, 1_000e18, owner);
        pool = new MockLendingPool(collateral, debt, LIQ_THRESHOLD_BPS, PRICE, owner);
        pool.setGuardian(guardian);

        // seed pool with debt-token liquidity so borrow() has something to lend
        debt.mint(address(pool), 100_000e18);
        vm.stopPrank();

        vm.startPrank(alice);
        collateral.faucet();
        debt.faucet();
        vm.stopPrank();
    }

    function test_depositAndBorrow_computesHealthFactor() public {
        vm.startPrank(alice);
        collateral.approve(address(pool), type(uint256).max);
        pool.depositCollateral(100e18); // 100 tokens * $3 = $300 collateral
        pool.borrow(200e18); // $200 debt
        vm.stopPrank();

        GuardianTypes.PositionView memory pos = pool.getPosition(alice);
        // HF = (300 * 0.8) / 200 = 1.2
        assertEq(pos.healthFactorWad, 1.2e18);
        assertEq(pos.collateralValueWad, 300e18);
        assertEq(pos.debtValueWad, 200e18);
    }

    function test_borrow_revertsIfUnsafe() public {
        vm.startPrank(alice);
        collateral.approve(address(pool), type(uint256).max);
        pool.depositCollateral(100e18); // $300 collateral
        vm.expectRevert(bytes("MockLendingPool: unsafe borrow"));
        pool.borrow(260e18); // HF would be (300*0.8)/260 = 0.923 < 1.05 min
        vm.stopPrank();
    }

    function test_guardianRepayFromReserve_improvesHealthFactor() public {
        vm.startPrank(alice);
        collateral.approve(address(pool), type(uint256).max);
        debt.approve(address(pool), type(uint256).max);
        pool.depositCollateral(100e18); // $300
        pool.borrow(200e18); // HF 1.2
        pool.depositDebtReserve(50e18);
        vm.stopPrank();

        vm.prank(guardian);
        uint256 hfAfter = pool.guardianRepayFromReserve(alice, 50e18);

        // debt now 150 -> HF = (300*0.8)/150 = 1.6
        assertEq(hfAfter, 1.6e18);
        GuardianTypes.PositionView memory pos = pool.getPosition(alice);
        assertEq(pos.debtAmount, 150e18);
    }

    function test_guardianRepay_revertsForNonGuardian() public {
        vm.expectRevert(bytes("MockLendingPool: not guardian"));
        pool.guardianRepayFromReserve(alice, 1e18);
    }

    function test_guardianDeleverage_sellsCollateralToRepayDebt() public {
        vm.startPrank(alice);
        collateral.approve(address(pool), type(uint256).max);
        pool.depositCollateral(100e18); // $300
        pool.borrow(200e18); // HF 1.2
        vm.stopPrank();

        vm.prank(guardian);
        // sell 20 collateral tokens ($60) at 0 slippage -> debt 200-60=140, collateral 80
        uint256 hfAfter = pool.guardianDeleverage(alice, 20e18, 0);

        GuardianTypes.PositionView memory pos = pool.getPosition(alice);
        assertEq(pos.collateralAmount, 80e18);
        assertEq(pos.debtAmount, 140e18);
        // HF = (80*3*0.8)/140 = 192/140 = 1.371428571428571428
        assertEq(hfAfter, pos.healthFactorWad);
        assertGt(hfAfter, 1.2e18);
    }

    function test_guardianSafeUnwind_closesPosition() public {
        vm.startPrank(alice);
        collateral.approve(address(pool), type(uint256).max);
        pool.depositCollateral(100e18); // $300
        pool.borrow(150e18);
        vm.stopPrank();

        vm.prank(guardian);
        pool.guardianSafeUnwind(alice, 0);

        GuardianTypes.PositionView memory pos = pool.getPosition(alice);
        assertEq(pos.collateralAmount, 0);
        assertEq(pos.debtAmount, 0);
        (uint256 debtReserve, ) = pool.reserves(alice);
        // proceeds 300 - debt 150 = 150 surplus credited to reserve
        assertEq(debtReserve, 150e18);
    }

    function test_slippage_reducesProceeds() public {
        vm.startPrank(alice);
        collateral.approve(address(pool), type(uint256).max);
        pool.depositCollateral(100e18);
        pool.borrow(150e18);
        vm.stopPrank();

        vm.prank(guardian);
        // 10% slippage: sell 100 collateral -> gross $300, net $270 -> repay 150, surplus 120
        pool.guardianSafeUnwind(alice, 1000);

        (uint256 debtReserve, ) = pool.reserves(alice);
        assertEq(debtReserve, 120e18);
    }
}
