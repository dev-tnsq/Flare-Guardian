// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

/// @notice Minimal mintable ERC20 used to stand in for FXRP (collateral) and a USD
/// stablecoin (debt) on Coston2, where the real FAsset/lending-market tokens are not
/// available in testnet-friendly, freely-mintable form. Any wallet can call `faucet()`
/// for demo tokens; the owner can mint arbitrary amounts for seeding scenarios.
contract MockERC20 is ERC20, Ownable {
    uint8 private immutable _decimals;
    uint256 public immutable faucetAmount;

    constructor(
        string memory name_,
        string memory symbol_,
        uint8 decimals_,
        uint256 faucetAmount_,
        address initialOwner
    ) ERC20(name_, symbol_) Ownable(initialOwner) {
        _decimals = decimals_;
        faucetAmount = faucetAmount_;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    /// @notice Public faucet so demo wallets can self-serve test collateral/debt tokens.
    function faucet() external {
        _mint(msg.sender, faucetAmount);
    }
}
