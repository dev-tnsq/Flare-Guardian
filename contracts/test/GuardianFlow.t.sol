// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { Test } from "forge-std/Test.sol";
import { MockERC20 } from "../src/tokens/MockERC20.sol";
import { MockLendingPool } from "../src/core/MockLendingPool.sol";
import { PolicyRegistry } from "../src/core/PolicyRegistry.sol";
import { PositionAdapter } from "../src/core/PositionAdapter.sol";
import { ProofRegistry } from "../src/core/ProofRegistry.sol";
import { ExecutionRouter } from "../src/core/ExecutionRouter.sol";
import { GuardianTypes } from "../src/core/GuardianTypes.sol";

/// @notice End-to-end test of the full rescue flow: policy creation -> position near
/// liquidation -> off-chain "TEE" signs a RescueDecision -> ExecutionRouter verifies +
/// dispatches -> ProofRegistry logs it. Mirrors exactly what the backend watcher +
/// policy engine + frontend do against a live Coston2 deployment.
contract GuardianFlowTest is Test {
    MockERC20 collateral;
    MockERC20 debtToken;
    MockLendingPool pool;
    PolicyRegistry policyRegistry;
    PositionAdapter positionAdapter;
    ProofRegistry proofRegistry;
    ExecutionRouter router;

    address owner = makeAddr("owner");
    address alice = makeAddr("alice");
    uint256 attesterPk = 0xA11CE;
    address attester;

    bytes32 constant MARKET_KEY = keccak256("FXRP-USDx-mock-market");
    uint256 constant PRICE = 3e18;
    uint256 constant LIQ_THRESHOLD_BPS = 8000;

    function setUp() public {
        attester = vm.addr(attesterPk);

        vm.startPrank(owner);
        collateral = new MockERC20("Mock FXRP", "mFXRP", 18, 1_000e18, owner);
        debtToken = new MockERC20("Mock USDx", "mUSDx", 18, 1_000e18, owner);
        pool = new MockLendingPool(collateral, debtToken, LIQ_THRESHOLD_BPS, PRICE, owner);
        policyRegistry = new PolicyRegistry();
        positionAdapter = new PositionAdapter(owner);
        proofRegistry = new ProofRegistry(owner);

        router = new ExecutionRouter(policyRegistry, positionAdapter, proofRegistry, pool, MARKET_KEY, owner);
        router.setAttester(attester);

        pool.setGuardian(address(router));
        positionAdapter.registerMarket(MARKET_KEY, pool, "FXRP/USDx mock market");
        proofRegistry.setExecutionRouter(address(router));

        debtToken.mint(address(pool), 100_000e18);
        vm.stopPrank();

        vm.startPrank(alice);
        collateral.faucet();
        debtToken.faucet();
        collateral.approve(address(pool), type(uint256).max);
        debtToken.approve(address(pool), type(uint256).max);

        pool.depositCollateral(100e18); // $300 @ price 3
        pool.borrow(225e18); // HF = (300*0.8)/225 = 1.0667 (passes 1.05 borrow floor, below 1.10 rescue threshold)
        pool.depositDebtReserve(100e18);

        policyRegistry.createPolicy(
            1.3e18, // warning
            1.10e18, // rescue threshold
            2500, // max 25% of debt/collateral per action
            100, // 1% slippage limit
            GuardianTypes.ActionType.SAFE_UNWIND,
            keccak256("alice-policy-v1")
        );
        vm.stopPrank();
    }

    function _signDecision(GuardianTypes.RescueDecision memory d) internal view returns (bytes memory sig) {
        bytes32 digest = router.hashDecision(
            GuardianTypes.RescueDecision({
                user: d.user,
                action: d.action,
                amount: d.amount,
                healthFactorBefore: d.healthFactorBefore,
                expectedHealthFactorAfter: d.expectedHealthFactorAfter,
                decisionId: d.decisionId,
                deadline: d.deadline
            })
        );
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(attesterPk, digest);
        sig = abi.encodePacked(r, s, v);
    }

    function test_fullRescueFlow_repayFromReserve() public {
        GuardianTypes.PositionView memory before = pool.getPosition(alice);
        assertLt(before.healthFactorWad, 1.10e18 + 0.05e18); // sanity: position is at risk

        GuardianTypes.RescueDecision memory decision = GuardianTypes.RescueDecision({
            user: alice,
            action: GuardianTypes.ActionType.REPAY_DEBT,
            amount: 50e18, // 50/225 = 22.2% < 25% cap
            healthFactorBefore: before.healthFactorWad,
            expectedHealthFactorAfter: 0, // informational only, not enforced on-chain
            decisionId: keccak256("decision-1"),
            deadline: uint64(block.timestamp + 1 hours)
        });

        bytes memory sig = _signDecision(decision);

        uint256 hfAfter = router.executeRescue(decision, sig);

        GuardianTypes.PositionView memory afterPos = pool.getPosition(alice);
        assertEq(afterPos.debtAmount, 175e18);
        assertGt(hfAfter, before.healthFactorWad);

        // proof was recorded
        ProofRegistry.DecisionRecord memory rec = proofRegistry.getDecision(decision.decisionId);
        assertEq(rec.user, alice);
        assertEq(rec.attester, attester);
        assertEq(uint8(rec.action), uint8(GuardianTypes.ActionType.REPAY_DEBT));
        assertEq(proofRegistry.totalDecisions(), 1);
    }

    function test_executeRescue_revertsOnReplay() public {
        GuardianTypes.PositionView memory before = pool.getPosition(alice);
        GuardianTypes.RescueDecision memory decision = GuardianTypes.RescueDecision({
            user: alice,
            action: GuardianTypes.ActionType.REPAY_DEBT,
            amount: 50e18,
            healthFactorBefore: before.healthFactorWad,
            expectedHealthFactorAfter: 0,
            decisionId: keccak256("decision-replay"),
            deadline: uint64(block.timestamp + 1 hours)
        });
        bytes memory sig = _signDecision(decision);

        router.executeRescue(decision, sig);

        vm.expectRevert(bytes("ExecutionRouter: replay"));
        router.executeRescue(decision, sig);
    }

    function test_executeRescue_revertsOnBadSignature() public {
        GuardianTypes.PositionView memory before = pool.getPosition(alice);
        GuardianTypes.RescueDecision memory decision = GuardianTypes.RescueDecision({
            user: alice,
            action: GuardianTypes.ActionType.REPAY_DEBT,
            amount: 50e18,
            healthFactorBefore: before.healthFactorWad,
            expectedHealthFactorAfter: 0,
            decisionId: keccak256("decision-bad-sig"),
            deadline: uint64(block.timestamp + 1 hours)
        });

        uint256 rogueKey = 0xBAD;
        bytes32 digest = router.hashDecision(decision);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(rogueKey, digest);
        bytes memory badSig = abi.encodePacked(r, s, v);

        vm.expectRevert(bytes("ExecutionRouter: bad attestation"));
        router.executeRescue(decision, badSig);
    }

    function test_executeRescue_revertsWhenExceedsPolicyBound() public {
        GuardianTypes.PositionView memory before = pool.getPosition(alice);
        GuardianTypes.RescueDecision memory decision = GuardianTypes.RescueDecision({
            user: alice,
            action: GuardianTypes.ActionType.REPAY_DEBT,
            amount: 200e18, // way over the 25% cap (57.5)
            healthFactorBefore: before.healthFactorWad,
            expectedHealthFactorAfter: 0,
            decisionId: keccak256("decision-oversize"),
            deadline: uint64(block.timestamp + 1 hours)
        });
        bytes memory sig = _signDecision(decision);

        vm.expectRevert(bytes("ExecutionRouter: action exceeds policy bound"));
        router.executeRescue(decision, sig);
    }

    function test_executeRescue_revertsWhenPolicyInactive() public {
        vm.prank(alice);
        policyRegistry.setActive(false);

        GuardianTypes.PositionView memory before = pool.getPosition(alice);
        GuardianTypes.RescueDecision memory decision = GuardianTypes.RescueDecision({
            user: alice,
            action: GuardianTypes.ActionType.REPAY_DEBT,
            amount: 50e18,
            healthFactorBefore: before.healthFactorWad,
            expectedHealthFactorAfter: 0,
            decisionId: keccak256("decision-inactive"),
            deadline: uint64(block.timestamp + 1 hours)
        });
        bytes memory sig = _signDecision(decision);

        vm.expectRevert(bytes("ExecutionRouter: policy inactive"));
        router.executeRescue(decision, sig);
    }

    function test_executeRescue_safeUnwind_requiresPolicyOptIn() public {
        // Bob's policy has emergencyFallback = REPAY_DEBT, not SAFE_UNWIND
        address bob = makeAddr("bob");
        vm.startPrank(bob);
        collateral.faucet();
        debtToken.faucet();
        collateral.approve(address(pool), type(uint256).max);
        debtToken.approve(address(pool), type(uint256).max);
        pool.depositCollateral(100e18);
        pool.borrow(150e18);
        policyRegistry.createPolicy(
            1.3e18,
            1.10e18,
            2500,
            100,
            GuardianTypes.ActionType.REPAY_DEBT,
            keccak256("bob-policy")
        );
        vm.stopPrank();

        GuardianTypes.PositionView memory before = pool.getPosition(bob);
        GuardianTypes.RescueDecision memory decision = GuardianTypes.RescueDecision({
            user: bob,
            action: GuardianTypes.ActionType.SAFE_UNWIND,
            amount: 0,
            healthFactorBefore: before.healthFactorWad,
            expectedHealthFactorAfter: 0,
            decisionId: keccak256("decision-unwind-unauthorized"),
            deadline: uint64(block.timestamp + 1 hours)
        });
        bytes memory sig = _signDecision(decision);

        vm.expectRevert(bytes("ExecutionRouter: unwind not authorized by policy"));
        router.executeRescue(decision, sig);
    }
}
