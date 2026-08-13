// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { GuardianTypes } from "./GuardianTypes.sol";

/// @title PolicyRegistry
/// @notice Stores the public bounds of each user's rescue policy (thresholds, size and
/// slippage limits, emergency fallback, active flag) plus a hash binding to the full
/// confidential rule set evaluated privately inside the TEE policy engine. The detailed
/// rule logic (e.g. "if volatility spikes AND LTV crosses X, unwind 25%") never has to
/// be published on-chain — only its hash, so the TEE's evaluation can be checked against
/// what the user actually authorized.
contract PolicyRegistry {
    mapping(address => GuardianTypes.Policy) private _policies;

    event PolicyCreated(address indexed user, bytes32 confidentialPolicyHash);
    event PolicyUpdated(address indexed user, bytes32 confidentialPolicyHash);
    event PolicyActiveSet(address indexed user, bool active);

    modifier onlyPolicyOwner(address user) {
        require(msg.sender == user, "PolicyRegistry: not policy owner");
        _;
    }

    function createPolicy(
        uint256 warningThresholdWad,
        uint256 rescueThresholdWad,
        uint16 maxActionSizeBps,
        uint16 slippageLimitBps,
        GuardianTypes.ActionType emergencyFallback,
        bytes32 confidentialPolicyHash
    ) external {
        _validateBounds(warningThresholdWad, rescueThresholdWad, maxActionSizeBps, slippageLimitBps);
        require(!_policies[msg.sender].active, "PolicyRegistry: policy exists, use update");

        _policies[msg.sender] = GuardianTypes.Policy({
            warningThresholdWad: warningThresholdWad,
            rescueThresholdWad: rescueThresholdWad,
            maxActionSizeBps: maxActionSizeBps,
            slippageLimitBps: slippageLimitBps,
            emergencyFallback: emergencyFallback,
            confidentialPolicyHash: confidentialPolicyHash,
            active: true,
            createdAt: uint64(block.timestamp),
            updatedAt: uint64(block.timestamp)
        });

        emit PolicyCreated(msg.sender, confidentialPolicyHash);
    }

    function updatePolicy(
        uint256 warningThresholdWad,
        uint256 rescueThresholdWad,
        uint16 maxActionSizeBps,
        uint16 slippageLimitBps,
        GuardianTypes.ActionType emergencyFallback,
        bytes32 confidentialPolicyHash
    ) external {
        _validateBounds(warningThresholdWad, rescueThresholdWad, maxActionSizeBps, slippageLimitBps);
        GuardianTypes.Policy storage p = _policies[msg.sender];
        require(p.createdAt != 0, "PolicyRegistry: no policy");

        p.warningThresholdWad = warningThresholdWad;
        p.rescueThresholdWad = rescueThresholdWad;
        p.maxActionSizeBps = maxActionSizeBps;
        p.slippageLimitBps = slippageLimitBps;
        p.emergencyFallback = emergencyFallback;
        p.confidentialPolicyHash = confidentialPolicyHash;
        p.updatedAt = uint64(block.timestamp);

        emit PolicyUpdated(msg.sender, confidentialPolicyHash);
    }

    /// @notice One-click emergency enable/disable required by the MVP scope — flips
    /// automation off instantly without touching any other policy parameter.
    function setActive(bool active) external {
        GuardianTypes.Policy storage p = _policies[msg.sender];
        require(p.createdAt != 0, "PolicyRegistry: no policy");
        p.active = active;
        p.updatedAt = uint64(block.timestamp);
        emit PolicyActiveSet(msg.sender, active);
    }

    function getPolicy(address user) external view returns (GuardianTypes.Policy memory) {
        return _policies[user];
    }

    function isActive(address user) external view returns (bool) {
        return _policies[user].active;
    }

    function _validateBounds(
        uint256 warningThresholdWad,
        uint256 rescueThresholdWad,
        uint16 maxActionSizeBps,
        uint16 slippageLimitBps
    ) internal pure {
        require(rescueThresholdWad > 0 && warningThresholdWad >= rescueThresholdWad, "PolicyRegistry: bad thresholds");
        require(
            maxActionSizeBps > 0 && maxActionSizeBps <= GuardianTypes.BPS_DENOMINATOR,
            "PolicyRegistry: bad action size"
        );
        require(slippageLimitBps <= GuardianTypes.BPS_DENOMINATOR, "PolicyRegistry: bad slippage");
    }
}
