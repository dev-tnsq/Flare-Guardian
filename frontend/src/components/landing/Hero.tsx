import Image from "next/image";
import Link from "next/link";
import { Container } from "./Container";
import { RiskTrajectory } from "./RiskTrajectory";

export function Hero() {
  return (
    <section className="scan-grid-bg relative overflow-hidden border-b border-border-subtle/60 pt-20 pb-16 md:pt-28 md:pb-24">
      <Container className="grid items-center gap-16 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border-subtle bg-bg-elevated px-3 py-1 text-xs font-medium tracking-wide text-text-secondary">
            <span className="h-1.5 w-1.5 rounded-full bg-risk-safe animate-pulse-soft" />
            Built for Flare Confidential Compute · Coston2 testnet
          </div>

          <h1 className="font-[family-name:var(--font-display)] text-5xl leading-[1.05] font-semibold tracking-tight text-text-primary md:text-6xl">
            Your DeFi position
            <br />
            should protect <span className="text-gradient-flare">itself.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-text-secondary">
            Flare Guardian privately monitors your collateral risk, evaluates your rescue policy inside a trusted
            execution environment, and automatically acts — before liquidation happens.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/dashboard"
              className="rounded-full bg-gradient-flare px-6 py-3 text-sm font-semibold text-black transition hover:opacity-90"
            >
              Protect My Position
            </Link>
            <a
              href="#confidential-compute"
              className="rounded-full border border-border-strong px-6 py-3 text-sm font-semibold text-text-primary transition hover:border-flare-orange/60 hover:bg-bg-elevated"
            >
              View Architecture
            </a>
          </div>

          <div className="mt-12 flex flex-wrap gap-x-10 gap-y-4 text-xs tracking-wide text-text-muted uppercase">
            <span>Private policy evaluation</span>
            <span>Pre-authorized execution only</span>
            <span>Verifiable on-chain proof</span>
          </div>
        </div>

        <div className="relative mx-auto flex w-full max-w-md items-center justify-center">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="animate-orbit-slow h-[340px] w-[340px] rounded-full border border-dashed border-flare-orange/25" />
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="animate-orbit-slow-reverse h-[260px] w-[260px] rounded-full border border-flare-pink/20" />
          </div>
          <div className="absolute h-[420px] w-[420px] rounded-full bg-flare-pink/10 blur-3xl" />

          <div className="relative z-10">
            <Image
              src="/brand/guardian-emblem-dark.png"
              alt="Flare Guardian emblem"
              width={220}
              height={220}
              priority
              className="drop-shadow-[0_0_60px_rgba(255,106,0,0.35)]"
            />
          </div>
        </div>
      </Container>

      <Container className="mt-16">
        <RiskTrajectory />
      </Container>
    </section>
  );
}
