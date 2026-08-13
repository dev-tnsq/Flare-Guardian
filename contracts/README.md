# Flare Guardian — contracts

Foundry project. See the [root README](../README.md) for the full architecture and the
"What's real vs. what's mocked" breakdown, and [DEPLOYMENT.md](./DEPLOYMENT.md) for the
Coston2 deploy walkthrough.

```bash
forge test                                                     # 18 tests
forge script script/Deploy.s.sol:Deploy --rpc-url coston2 --broadcast
node sync-env.js                                               # syncs addresses into backend/ and frontend/
node export-abi.js                                             # re-exports ABIs after a contract change
```

Built with [Foundry](https://book.getfoundry.sh/).
