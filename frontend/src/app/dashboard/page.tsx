"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useAccount } from "wagmi";
import { api } from "@/lib/api";
import { isDeployed as contractsDeployed } from "@/lib/contracts";
import { useHealth } from "@/hooks/useGuardian";
import { ConnectBar } from "@/components/dashboard/ConnectBar";
import { PositionOverview } from "@/components/dashboard/PositionOverview";
import { PositionActions } from "@/components/dashboard/PositionActions";
import { ReservePanel } from "@/components/dashboard/ReservePanel";
import { PolicyPanel } from "@/components/dashboard/PolicyPanel";
import { SimulationPanel } from "@/components/dashboard/SimulationPanel";
import { BacktestChart } from "@/components/dashboard/BacktestChart";
import { ProofHistory } from "@/components/dashboard/ProofHistory";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { DemoControls } from "@/components/dashboard/DemoControls";

export default function DashboardPage() {
  const { address, isConnected } = useAccount();
  const { data: health } = useHealth();

  useEffect(() => {
    if (address) {
      api.track(address).catch(() => {});
    }
  }, [address]);

  const backendUp = Boolean(health?.ok);
  const deployed = contractsDeployed() && (health ? health.deployed : true);

  return (
    <div className="min-h-screen scan-grid-bg">
      <header className="sticky top-0 z-40 border-b border-border-subtle/60 bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/brand/guardian-emblem-dark.png" alt="" width={26} height={26} className="rounded-md" />
            <span className="font-[family-name:var(--font-display)] text-[15px] font-semibold tracking-tight">
              Flare Guardian
            </span>
          </Link>
          <ConnectBar />
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-6 py-8">
        {!backendUp && (
          <Banner tone="warning">
            Can&apos;t reach the backend at <code className="font-[family-name:var(--font-mono)]">{api.base}</code>. Start it
            with <code className="font-[family-name:var(--font-mono)]">npm run dev</code> in <code>backend/</code>.
          </Banner>
        )}
        {backendUp && !deployed && (
          <Banner tone="warning">
            Contracts aren&apos;t deployed yet. Run the Foundry deploy script, then fill in the addresses in{" "}
            <code className="font-[family-name:var(--font-mono)]">frontend/.env.local</code> and{" "}
            <code className="font-[family-name:var(--font-mono)]">backend/.env</code>.
          </Banner>
        )}
        {!isConnected && (
          <Banner tone="info">Connect a wallet on Coston2 to view and manage your position.</Banner>
        )}

        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-6">
            <PositionOverview address={address} />
            <SimulationPanel address={address} />
            <BacktestChart address={address} />
            <ProofHistory address={address} />
          </div>
          <div className="space-y-6">
            <PolicyPanel address={address} />
            <PositionActions address={address} />
            <ReservePanel address={address} />
            <DemoControls address={address} />
            <ActivityFeed />
          </div>
        </div>
      </main>
    </div>
  );
}

function Banner({ tone, children }: { tone: "warning" | "info"; children: React.ReactNode }) {
  return (
    <div
      className={
        tone === "warning"
          ? "mb-6 rounded-xl border border-flare-amber/30 bg-flare-amber/10 px-4 py-3 text-sm text-flare-amber"
          : "mb-6 rounded-xl border border-border-subtle bg-bg-elevated px-4 py-3 text-sm text-text-secondary"
      }
    >
      {children}
    </div>
  );
}
