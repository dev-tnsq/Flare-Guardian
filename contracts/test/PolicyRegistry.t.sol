// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { Test } from "forge-std/Test.sol";
import { PolicyRegistry } from "../src/core/PolicyRegistry.sol";
import { GuardianTypes } from "../src/core/GuardianTypes.sol";

contract PolicyRegistryTest is Test {
    PolicyRegistry registry;
    address alice = makeAddr("alice");

    function setUp() public {
        registry = new PolicyRegistry();
    }

    function test_createPolicy_storesBounds() public {
        vm.prank(alice);
        registry.createPolicy(1.3e18, 1.18e18, 2500, 100, GuardianTypes.ActionType.SAFE_UNWIND, keccak256("policy-v1"));

        GuardianTypes.Policy memory p = registry.getPolicy(alice);
        assertEq(p.warningThresholdWad, 1.3e18);
        assertEq(p.rescueThresholdWad, 1.18e18);
        assertEq(p.maxActionSizeBps, 2500);
        assertTrue(p.active);
        assertTrue(registry.isActive(alice));
    }

    function test_createPolicy_revertsOnBadThresholds() public {
        vm.prank(alice);
        vm.expectRevert(bytes("PolicyRegistry: bad thresholds"));
        // warning < rescue is invalid (warning should be >= rescue: it fires first, earlier)
        registry.createPolicy(1.1e18, 1.18e18, 2500, 100, GuardianTypes.ActionType.SAFE_UNWIND, bytes32(0));
    }

    function test_setActive_emergencyToggle() public {
        vm.startPrank(alice);
        registry.createPolicy(1.3e18, 1.18e18, 2500, 100, GuardianTypes.ActionType.SAFE_UNWIND, bytes32(0));
        registry.setActive(false);
        vm.stopPrank();

        assertFalse(registry.isActive(alice));
    }

    function test_updatePolicy_revertsWithoutExistingPolicy() public {
        vm.prank(alice);
        vm.expectRevert(bytes("PolicyRegistry: no policy"));
        registry.updatePolicy(1.3e18, 1.18e18, 2500, 100, GuardianTypes.ActionType.SAFE_UNWIND, bytes32(0));
    }

    function test_createPolicy_revertsIfAlreadyExists() public {
        vm.startPrank(alice);
        registry.createPolicy(1.3e18, 1.18e18, 2500, 100, GuardianTypes.ActionType.SAFE_UNWIND, bytes32(0));
        vm.expectRevert(bytes("PolicyRegistry: policy exists, use update"));
        registry.createPolicy(1.3e18, 1.18e18, 2500, 100, GuardianTypes.ActionType.SAFE_UNWIND, bytes32(0));
        vm.stopPrank();
    }
}
