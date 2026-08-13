// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { ContractRegistry } from "flare-foundry-periphery-package/coston2/ContractRegistry.sol";
import { FtsoV2Interface } from "flare-foundry-periphery-package/coston2/FtsoV2Interface.sol";

/// @notice Reads a real FTSOv2 feed (e.g. XRP/USD) from Flare's on-chain oracle via the
/// canonical FlareContractRegistry, and caches the last value for consumers like
/// MockLendingPool. Anyone can call `refresh()` and pay the small FTSOv2 read fee
/// (usually 0 on Coston2) — the watcher backend does this on a timer.
///
/// A `demoOverride` escape hatch lets the contract owner push a scripted price during a
/// live demo (e.g. to reliably simulate a market crash on stage) without waiting on real
/// market volatility. When unset, `latestPrice()` always reflects the real FTSOv2 feed.
contract FtsoPriceOracle is Ownable {
    FtsoV2Interface public immutable ftsoV2;
    bytes21 public immutable feedId;

    uint256 public lastPriceWad; // 18-decimal fixed point, from FTSOv2
    uint64 public lastTimestamp;

    bool public demoOverrideActive;
    uint256 public demoOverridePriceWad;

    event PriceRefreshed(uint256 priceWad, uint64 timestamp);
    event DemoOverrideSet(bool active, uint256 priceWad);

    constructor(bytes21 _feedId, address initialOwner) Ownable(initialOwner) {
        feedId = _feedId;
        ftsoV2 = ContractRegistry.getFtsoV2();
    }

    /// @notice Pulls the latest value for `feedId` from FTSOv2, paying whatever fee
    /// FeeCalculator requires (0 for most standard feeds on Coston2) and refunding
    /// any excess sent.
    function refresh() external payable returns (uint256 priceWad, uint64 timestamp) {
        uint256 fee = ftsoV2.calculateFeeById(feedId);
        require(msg.value >= fee, "FtsoPriceOracle: insufficient fee");

        (priceWad, timestamp) = ftsoV2.getFeedByIdInWei{ value: fee }(feedId);
        lastPriceWad = priceWad;
        lastTimestamp = timestamp;
        emit PriceRefreshed(priceWad, timestamp);

        if (msg.value > fee) {
            (bool ok, ) = msg.sender.call{ value: msg.value - fee }("");
            require(ok, "FtsoPriceOracle: refund failed");
        }
    }

    /// @notice The price consumers should use: the demo override while a scenario is
    /// staged, otherwise the last real FTSOv2 read.
    function latestPrice() external view returns (uint256 priceWad, uint64 timestamp, bool isDemo) {
        if (demoOverrideActive) {
            return (demoOverridePriceWad, uint64(block.timestamp), true);
        }
        return (lastPriceWad, lastTimestamp, false);
    }

    function setDemoOverride(bool active, uint256 priceWad) external onlyOwner {
        demoOverrideActive = active;
        demoOverridePriceWad = priceWad;
        emit DemoOverrideSet(active, priceWad);
    }
}
