import Link from "next/link";
import { Container, SectionLabel } from "./Container";

export function PolicyBuilderPreview() {
  return (
    <section id="policy-builder" className="border-b border-border-subtle/60 py-24">
      <Container>
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <div>
            <SectionLabel>Policy builder</SectionLabel>
            <h2 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight md:text-5xl">
              Program financial safety rules.
              <br />
              <span className="text-gradient-flare">No code required.</span>
            </h2>
            <p className="mt-6 max-w-md text-base leading-relaxed text-text-secondary">
              Set the thresholds. Set the action. Set the limits. Flare Guardian evaluates the rest privately, and
              only ever acts within the bounds you authorized on-chain.
            </p>
            <Link
              href="/dashboard"
              className="mt-8 inline-flex rounded-full bg-gradient-flare px-6 py-3 text-sm font-semibold text-black transition hover:opacity-90"
            >
              Build my policy
            </Link>
          </div>

          <div className="card-surface card-glow p-8">
            <div className="space-y-6 font-[family-name:var(--font-mono)]">
              <Row label="WHEN">
                <Pill>Health Factor</Pill>
              </Row>
              <Row label="IS BELOW">
                <span className="text-3xl font-bold text-flare-amber">1.18</span>
              </Row>
              <Row label="THEN">
                <Pill accent>Repay</Pill>
              </Row>
              <Row label="">
                <span className="text-3xl font-bold text-gradient-flare">20%</span>
                <span className="ml-2 text-sm text-text-secondary">of debt</span>
              </Row>
            </div>

            <button
              type="button"
              className="mt-8 w-full rounded-xl bg-gradient-flare py-3 text-sm font-semibold text-black transition hover:opacity-90"
            >
              Activate Guardian
            </button>
          </div>
        </div>
      </Container>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between border-b border-border-subtle pb-4 last:border-0 last:pb-0">
      <span className="text-xs font-semibold tracking-[0.2em] text-text-muted uppercase">{label}</span>
      <div className="flex items-center">{children}</div>
    </div>
  );
}

function Pill({ children, accent }: { children: React.ReactNode; accent?: boolean }) {
  return (
    <span
      className={
        accent
          ? "rounded-full bg-gradient-flare px-4 py-1.5 text-sm font-semibold text-black"
          : "rounded-full border border-border-strong px-4 py-1.5 text-sm font-semibold text-text-primary"
      }
    >
      {children}
    </span>
  );
}
