// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { GuardianTypes } from "../core/GuardianTypes.sol";

/// @notice Adapter interface any lending/vault protocol can implement so PositionAdapter
/// (and the off-chain watcher) can read a normalized health-factor view without caring
/// about protocol-specific storage layouts. MockLendingPool implements this for the
/// hackathon scope; a future KineticAdapter or vault adapter would implement the same
/// interface against the real protocol's contracts.
interface IPositionSource {
    function getPosition(address user) external view returns (GuardianTypes.PositionView memory);
    function liquidationThresholdBps() external view returns (uint256);
    function collateralToken() external view returns (address);
    function debtToken() external view returns (address);
}
