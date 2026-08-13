// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

/// @notice Shared enums and structs used across the Flare Guardian protocol.
library GuardianTypes {
    /// @dev All amounts / prices in this library use 18-decimal fixed point ("WAD") unless noted.
    uint256 internal constant WAD = 1e18;
    uint16 internal constant BPS_DENOMINATOR = 10_000;

    /// @notice The set of rescue actions the ExecutionRouter is allowed to dispatch.
    enum ActionType {
        REPAY_DEBT, // 0: repay part of outstanding debt from reserves
        ADD_COLLATERAL, // 1: top up collateral to restore health factor
        PARTIAL_DELEVERAGE, // 2: sell a slice of collateral to repay debt (reduces both sides)
        SAFE_UNWIND // 3: close the position into the safest available route
    }

    /// @notice Normalized, protocol-agnostic view of a collateralized position.
    /// Produced by any contract implementing IPositionSource (adapter pattern).
    struct PositionView {
        address user;
        uint256 collateralAmount; // in collateral token's native decimals
        uint256 debtAmount; // in debt token's native decimals
        uint256 collateralPriceWad; // price of 1 collateral token in debt-token terms, 18dp
        uint256 collateralValueWad; // collateralAmount priced in debt terms, 18dp
        uint256 debtValueWad; // debtAmount, 18dp
        uint256 liquidationThresholdBps; // e.g. 8000 = 80%
        uint256 healthFactorWad; // (collateralValue * liqThreshold) / debtValue, 18dp. type(uint256).max if no debt.
        uint256 ltvBps; // debtValue / collateralValue in bps
    }

    /// @notice A user's confidential rescue policy (public bounds only — the fine-grained
    /// rule logic is evaluated privately inside the TEE policy engine and referenced here
    /// only by hash for on-chain integrity binding).
    struct Policy {
        uint256 warningThresholdWad; // health factor at which the watcher starts tight polling
        uint256 rescueThresholdWad; // health factor at which a rescue may be triggered
        uint16 maxActionSizeBps; // max % of debt/collateral touched by a single rescue action
        uint16 slippageLimitBps; // max acceptable slippage for deleverage/unwind routes
        ActionType emergencyFallback; // action to take if no other route is viable
        bytes32 confidentialPolicyHash; // keccak256 of the full private policy evaluated in the TEE
        bool active;
        uint64 createdAt;
        uint64 updatedAt;
    }

    /// @notice The payload the TEE-aligned policy engine signs after evaluating a policy.
    /// ExecutionRouter verifies this signature (recovered against a registered attester key)
    /// before dispatching any on-chain action. This stands in for full Flare Confidential
    /// Compute (FCC) attestation, which is not yet publicly production-ready (see README).
    struct RescueDecision {
        address user;
        ActionType action;
        uint256 amount; // action-specific: debt repaid / collateral added / collateral sold
        uint256 healthFactorBefore;
        uint256 expectedHealthFactorAfter;
        bytes32 decisionId; // unique per evaluation, prevents replay
        uint64 deadline;
    }
}
