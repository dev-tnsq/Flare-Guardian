import Image from "next/image";
import Link from "next/link";
import { Container } from "./Container";

export function CtaSection() {
  return (
    <section className="border-b border-border-subtle/60 py-24">
      <Container className="text-center">
        <h2 className="mx-auto max-w-2xl font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight md:text-5xl">
          Detect. Verify. <span className="text-gradient-flare">Rescue.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-base text-text-secondary">
          Connect a wallet on Coston2, set your policy, and let Flare Guardian watch the threshold.
        </p>
        <Link
          href="/dashboard"
          className="mt-8 inline-flex rounded-full bg-gradient-flare px-7 py-3.5 text-sm font-semibold text-black transition hover:opacity-90"
        >
          Protect My Position
        </Link>
      </Container>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="py-12">
      <Container className="flex flex-col items-center justify-between gap-6 md:flex-row">
        <div className="flex items-center gap-2.5">
          <Image src="/brand/guardian-emblem-dark.png" alt="" width={22} height={22} className="rounded-md opacity-80" />
          <span className="text-sm text-text-secondary">Flare Guardian — Private rescue before public wreckage.</span>
        </div>
        <div className="flex items-center gap-6 text-xs text-text-muted">
          <span>Built for the Flare Summer Signal Hackathon · Confidential Compute Apps track</span>
        </div>
      </Container>
    </footer>
  );
}
