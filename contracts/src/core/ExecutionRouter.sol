// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { EIP712 } from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import { ECDSA } from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import { GuardianTypes } from "./GuardianTypes.sol";
import { PolicyRegistry } from "./PolicyRegistry.sol";
import { PositionAdapter } from "./PositionAdapter.sol";
import { ProofRegistry } from "./ProofRegistry.sol";
import { MockLendingPool } from "./MockLendingPool.sol";

/// @title ExecutionRouter
/// @notice The only contract allowed to trigger a rescue on MockLendingPool. It accepts a
/// RescueDecision produced by the off-chain TEE policy engine, verifies it was signed by
/// the registered attester key (EIP-712, `ecrecover`-checked — standing in for a real
/// Flare Confidential Compute attestation, see README), re-validates the decision against
/// the user's on-chain policy bounds (defense in depth — the router never simply trusts
/// the TEE blindly), then dispatches the action and writes the proof to ProofRegistry.
contract ExecutionRouter is Ownable, EIP712 {
    using ECDSA for bytes32;

    bytes32 public constant RESCUE_DECISION_TYPEHASH =
        keccak256(
            "RescueDecision(address user,uint8 action,uint256 amount,uint256 healthFactorBefore,uint256 expectedHealthFactorAfter,bytes32 decisionId,uint64 deadline)"
        );

    PolicyRegistry public immutable policyRegistry;
    PositionAdapter public immutable positionAdapter;
    ProofRegistry public immutable proofRegistry;
    MockLendingPool public immutable lendingPool;
    bytes32 public immutable marketKey;

    address public attester;
    mapping(bytes32 => bool) public usedDecisions;

    event AttesterSet(address indexed attester);
    event RescueExecuted(
        address indexed user,
        GuardianTypes.ActionType action,
        uint256 amount,
        bytes32 decisionId,
        uint256 healthFactorAfter
    );

    constructor(
        PolicyRegistry _policyRegistry,
        PositionAdapter _positionAdapter,
        ProofRegistry _proofRegistry,
        MockLendingPool _lendingPool,
        bytes32 _marketKey,
        address initialOwner
    ) EIP712("FlareGuardianExecutionRouter", "1") Ownable(initialOwner) {
        policyRegistry = _policyRegistry;
        positionAdapter = _positionAdapter;
        proofRegistry = _proofRegistry;
        lendingPool = _lendingPool;
        marketKey = _marketKey;
    }

    function setAttester(address _attester) external onlyOwner {
        attester = _attester;
        emit AttesterSet(_attester);
    }

    /// @notice EIP-712 domain separator, exposed so the backend can build a matching
    /// digest for the TEE-mock engine to sign.
    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    function hashDecision(GuardianTypes.RescueDecision calldata decision) public view returns (bytes32) {
        bytes32 structHash = keccak256(
            abi.encode(
                RESCUE_DECISION_TYPEHASH,
                decision.user,
                uint8(decision.action),
                decision.amount,
                decision.healthFactorBefore,
                decision.expectedHealthFactorAfter,
                decision.decisionId,
                decision.deadline
            )
        );
        return _hashTypedDataV4(structHash);
    }

    function executeRescue(
        GuardianTypes.RescueDecision calldata decision,
        bytes calldata signature
    ) external returns (uint256 healthFactorAfter) {
        require(block.timestamp <= decision.deadline, "ExecutionRouter: expired");
        require(!usedDecisions[decision.decisionId], "ExecutionRouter: replay");
        require(attester != address(0), "ExecutionRouter: attester not set");

        bytes32 digest = hashDecision(decision);
        address signer = ECDSA.recover(digest, signature);
        require(signer == attester, "ExecutionRouter: bad attestation");

        GuardianTypes.Policy memory policy = policyRegistry.getPolicy(decision.user);
        require(policy.active, "ExecutionRouter: policy inactive");

        GuardianTypes.PositionView memory pos = positionAdapter.getPosition(marketKey, decision.user);
        _checkActionBounds(decision, policy, pos);

        usedDecisions[decision.decisionId] = true;

        if (decision.action == GuardianTypes.ActionType.REPAY_DEBT) {
            healthFactorAfter = lendingPool.guardianRepayFromReserve(decision.user, decision.amount);
        } else if (decision.action == GuardianTypes.ActionType.ADD_COLLATERAL) {
            healthFactorAfter = lendingPool.guardianAddCollateralFromReserve(decision.user, decision.amount);
        } else if (decision.action == GuardianTypes.ActionType.PARTIAL_DELEVERAGE) {
            healthFactorAfter = lendingPool.guardianDeleverage(decision.user, decision.amount, policy.slippageLimitBps);
        } else {
            healthFactorAfter = lendingPool.guardianSafeUnwind(decision.user, policy.slippageLimitBps);
        }

        proofRegistry.recordDecision(
            decision.user,
            decision.action,
            decision.amount,
            decision.healthFactorBefore,
            healthFactorAfter,
            decision.decisionId,
            signature,
            signer
        );

        emit RescueExecuted(decision.user, decision.action, decision.amount, decision.decisionId, healthFactorAfter);
    }

    function _checkActionBounds(
        GuardianTypes.RescueDecision calldata decision,
        GuardianTypes.Policy memory policy,
        GuardianTypes.PositionView memory pos
    ) internal pure {
        if (decision.action == GuardianTypes.ActionType.SAFE_UNWIND) {
            require(
                policy.emergencyFallback == GuardianTypes.ActionType.SAFE_UNWIND,
                "ExecutionRouter: unwind not authorized by policy"
            );
            return;
        }

        uint256 base = decision.action == GuardianTypes.ActionType.REPAY_DEBT ? pos.debtAmount : pos.collateralAmount;
        uint256 cap = (base * policy.maxActionSizeBps) / GuardianTypes.BPS_DENOMINATOR;
        require(decision.amount > 0 && decision.amount <= cap, "ExecutionRouter: action exceeds policy bound");
    }
}
