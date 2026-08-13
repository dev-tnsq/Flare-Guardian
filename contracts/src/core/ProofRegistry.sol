// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { GuardianTypes } from "./GuardianTypes.sol";

/// @title ProofRegistry
/// @notice Append-only log linking each executed rescue back to the TEE decision that
/// authorized it: the decision id, the attester signature, and the before/after health
/// factor. This is what the UI's "TEE proof / attestation display" reads, and is the
/// piece that would be swapped for a native Flare Confidential Compute attestation
/// reference once FCC is generally available (see README for current FCC status).
contract ProofRegistry is Ownable {
    struct DecisionRecord {
        address user;
        GuardianTypes.ActionType action;
        uint256 amount;
        uint256 healthFactorBefore;
        uint256 healthFactorAfter;
        bytes32 decisionId;
        bytes attesterSignature;
        address attester;
        uint256 blockNumber;
        uint64 timestamp;
    }

    address public executionRouter;

    mapping(bytes32 => DecisionRecord) public decisions;
    mapping(address => bytes32[]) public userDecisionIds;
    bytes32[] public allDecisionIds;

    event DecisionRecorded(
        bytes32 indexed decisionId,
        address indexed user,
        GuardianTypes.ActionType action,
        uint256 healthFactorBefore,
        uint256 healthFactorAfter,
        address attester
    );
    event ExecutionRouterSet(address indexed router);

    modifier onlyRouter() {
        require(msg.sender == executionRouter, "ProofRegistry: not router");
        _;
    }

    constructor(address initialOwner) Ownable(initialOwner) {}

    function setExecutionRouter(address router) external onlyOwner {
        executionRouter = router;
        emit ExecutionRouterSet(router);
    }

    function recordDecision(
        address user,
        GuardianTypes.ActionType action,
        uint256 amount,
        uint256 healthFactorBefore,
        uint256 healthFactorAfter,
        bytes32 decisionId,
        bytes calldata attesterSignature,
        address attester
    ) external onlyRouter {
        require(decisions[decisionId].timestamp == 0, "ProofRegistry: already recorded");

        decisions[decisionId] = DecisionRecord({
            user: user,
            action: action,
            amount: amount,
            healthFactorBefore: healthFactorBefore,
            healthFactorAfter: healthFactorAfter,
            decisionId: decisionId,
            attesterSignature: attesterSignature,
            attester: attester,
            blockNumber: block.number,
            timestamp: uint64(block.timestamp)
        });
        userDecisionIds[user].push(decisionId);
        allDecisionIds.push(decisionId);

        emit DecisionRecorded(decisionId, user, action, healthFactorBefore, healthFactorAfter, attester);
    }

    function getUserHistory(address user) external view returns (bytes32[] memory) {
        return userDecisionIds[user];
    }

    function getDecision(bytes32 decisionId) external view returns (DecisionRecord memory) {
        return decisions[decisionId];
    }

    function totalDecisions() external view returns (uint256) {
        return allDecisionIds.length;
    }
}
