"use client";

import { useAccount, useConnect, useDisconnect, useSwitchChain, useBalance } from "wagmi";
import { formatUnits } from "viem";
import { coston2 } from "@/lib/wagmi";
import { shortAddress } from "@/lib/format";
import { faucetUrl } from "@/lib/contracts";

export function ConnectBar() {
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const { data: balance } = useBalance({ address, chainId: coston2.id, query: { enabled: Boolean(address) } });

  if (!isConnected) {
    const injectedConnector = connectors[0];
    return (
      <button
        type="button"
        onClick={() => injectedConnector && connect({ connector: injectedConnector, chainId: coston2.id })}
        disabled={isPending || !injectedConnector}
        className="rounded-full bg-gradient-flare px-5 py-2.5 text-sm font-semibold text-black transition hover:opacity-90 disabled:opacity-50"
      >
        {isPending ? "Connecting…" : injectedConnector ? "Connect Wallet" : "No wallet found"}
      </button>
    );
  }

  if (chainId !== coston2.id) {
    return (
      <button
        type="button"
        onClick={() => switchChain({ chainId: coston2.id })}
        className="rounded-full border border-flare-amber/50 bg-flare-amber/10 px-5 py-2.5 text-sm font-semibold text-flare-amber transition hover:bg-flare-amber/20"
      >
        Switch to Coston2
      </button>
    );
  }

  const formattedBalance = balance ? Number(formatUnits(balance.value, balance.decimals)) : 0;

  return (
    <div className="flex items-center gap-3">
      {balance && formattedBalance < 0.05 && (
        <a href={faucetUrl} target="_blank" rel="noreferrer" className="text-xs text-flare-amber underline underline-offset-2">
          Low on C2FLR — faucet
        </a>
      )}
      <div className="rounded-full border border-border-subtle bg-bg-elevated px-4 py-2 text-xs text-text-secondary">
        <span className="mono-figures">{formattedBalance.toFixed(3)} C2FLR</span>
      </div>
      <button
        type="button"
        onClick={() => disconnect()}
        className="rounded-full border border-border-strong px-4 py-2 text-xs font-semibold text-text-primary transition hover:bg-bg-elevated"
      >
        {shortAddress(address)}
      </button>
    </div>
  );
}
