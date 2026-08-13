// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { Script, console } from "forge-std/Script.sol";
import { MockERC20 } from "../src/tokens/MockERC20.sol";
import { MockLendingPool } from "../src/core/MockLendingPool.sol";
import { PolicyRegistry } from "../src/core/PolicyRegistry.sol";
import { PositionAdapter } from "../src/core/PositionAdapter.sol";
import { ProofRegistry } from "../src/core/ProofRegistry.sol";
import { ExecutionRouter } from "../src/core/ExecutionRouter.sol";
import { FtsoPriceOracle } from "../src/oracle/FtsoPriceOracle.sol";

/// @notice Deploys the full Flare Guardian stack to Coston2 (or any Flare network with
/// FTSOv2 live) and wires the contracts together. Run with:
///   forge script script/Deploy.s.sol:Deploy --rpc-url coston2 --broadcast --verify -vvvv
contract Deploy is Script {
    // FTSOv2 anchor feed id for XRP/USD, same on every Flare network
    // (category 0x01 = crypto, ascii "XRP/USD", zero-padded to bytes21).
    bytes21 constant XRP_USD_FEED_ID = 0x015852502f55534400000000000000000000000000;

    uint256 constant LIQUIDATION_THRESHOLD_BPS = 8000; // 80%
    uint256 constant SEED_PRICE_WAD = 3e18; // fallback price ($3) used until the oracle is synced
    uint256 constant POOL_DEBT_LIQUIDITY = 1_000_000e18; // mUSDx seeded into the pool for borrowing

    function run() external {
        uint256 deployerPk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(deployerPk);
        console.log("Deployer:", deployer);
        console.log("Deployer balance (wei):", deployer.balance);

        vm.startBroadcast(deployerPk);

        MockERC20 collateral = new MockERC20("Mock FXRP", "mFXRP", 18, 1_000e18, deployer);
        MockERC20 debt = new MockERC20("Mock USDx", "mUSDx", 18, 1_000e18, deployer);

        MockLendingPool pool = new MockLendingPool(
            collateral,
            debt,
            LIQUIDATION_THRESHOLD_BPS,
            SEED_PRICE_WAD,
            deployer
        );

        PolicyRegistry policyRegistry = new PolicyRegistry();
        PositionAdapter positionAdapter = new PositionAdapter(deployer);
        ProofRegistry proofRegistry = new ProofRegistry(deployer);

        bytes32 marketKey = keccak256("FXRP-USDx-mock-market-v1");
        ExecutionRouter router = new ExecutionRouter(
            policyRegistry,
            positionAdapter,
            proofRegistry,
            pool,
            marketKey,
            deployer
        );

        FtsoPriceOracle oracle = new FtsoPriceOracle(XRP_USD_FEED_ID, deployer);

        // Wire everything together.
        pool.setGuardian(address(router));
        pool.setPriceOracle(oracle, true);
        positionAdapter.registerMarket(marketKey, pool, "FXRP/USDx mock market (Kinetic-style, hackathon scope)");
        proofRegistry.setExecutionRouter(address(router));

        // Attester defaults to the deployer key; the backend overwrites this with the
        // TEE-mock engine's own signing key once it starts up (see backend/.env).
        address attesterOverride = vm.envOr("TEE_ATTESTER_ADDRESS", deployer);
        router.setAttester(attesterOverride);

        // Seed pool liquidity so borrow() has something to lend out in the demo.
        debt.mint(address(pool), POOL_DEBT_LIQUIDITY);

        // Best-effort real FTSOv2 read so the pool starts on a live XRP/USD price instead
        // of the manual seed value. Falls back silently if the feed/fee call reverts
        // (e.g. on a network without FTSOv2 live) — SEED_PRICE_WAD stays in effect.
        try oracle.ftsoV2().calculateFeeById(XRP_USD_FEED_ID) returns (uint256 fee) {
            try oracle.refresh{ value: fee }() returns (uint256 priceWad, uint64 ts) {
                console.log("FTSOv2 XRP/USD price (wei):", priceWad);
                console.log("FTSOv2 timestamp:", ts);
                pool.syncPriceFromOracle();
            } catch {
                console.log("FTSOv2 refresh() failed, keeping manual seed price");
            }
        } catch {
            console.log("FTSOv2 calculateFeeById() failed, keeping manual seed price");
        }

        vm.stopBroadcast();

        console.log("== Flare Guardian deployment ==");
        console.log("MockERC20 collateral (mFXRP):", address(collateral));
        console.log("MockERC20 debt (mUSDx):      ", address(debt));
        console.log("MockLendingPool:             ", address(pool));
        console.log("PolicyRegistry:               ", address(policyRegistry));
        console.log("PositionAdapter:              ", address(positionAdapter));
        console.log("ProofRegistry:                ", address(proofRegistry));
        console.log("ExecutionRouter:              ", address(router));
        console.log("FtsoPriceOracle:              ", address(oracle));
        console.log("Market key (bytes32):");
        console.logBytes32(marketKey);
    }
}
