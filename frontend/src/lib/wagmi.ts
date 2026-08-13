import { http, createConfig } from "wagmi";
import { flareTestnet } from "wagmi/chains";
import { injected } from "wagmi/connectors";

const rpcUrl = process.env.NEXT_PUBLIC_COSTON2_RPC_URL ?? "https://coston2-api.flare.network/ext/C/rpc";

export const coston2 = {
  ...flareTestnet,
  rpcUrls: { default: { http: [rpcUrl] } },
};

export const wagmiConfig = createConfig({
  chains: [coston2],
  connectors: [injected({ shimDisconnect: true })],
  transports: {
    [coston2.id]: http(rpcUrl),
  },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
