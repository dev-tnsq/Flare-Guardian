import { Container, SectionLabel } from "./Container";

export function TrustSection() {
  return (
    <section id="trust" className="border-b border-border-subtle/60 py-24">
      <Container>
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <div>
            <SectionLabel>Trust &amp; attestation</SectionLabel>
            <h2 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight md:text-5xl">
              Don&apos;t trust.
              <br />
              <span className="text-gradient-flare">Verify.</span>
            </h2>
            <p className="mt-6 max-w-md text-base leading-relaxed text-text-secondary">
              Every rescue is bound to a signed decision and logged on-chain in ProofRegistry — the health factor
              before, the action taken, the health factor after, and the attester that authorized it.
            </p>
          </div>

          <div className="card-surface p-6 md:p-8">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-[0.2em] text-text-muted uppercase">Sample proof record</span>
              <span className="rounded-full border border-border-strong px-2 py-0.5 text-[10px] font-semibold tracking-wide text-text-muted uppercase">
                Illustrative demo data
              </span>
            </div>

            <div className="space-y-4 font-[family-name:var(--font-mono)] text-sm">
              <ProofRow label="Policy hash" value="0x8f2a...91ac" />
              <ProofRow label="TEE attestation" value="VERIFIED" ok />
              <ProofRow label="Execution" value="CONFIRMED" ok />
              <ProofRow label="Health factor" value="1.09 → 1.42" />
              <ProofRow label="Timestamp" value="12:43:08 UTC" />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

function ProofRow({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-border-subtle pb-3 last:border-0 last:pb-0">
      <span className="text-text-muted">{label}</span>
      <span className={ok ? "flex items-center gap-1.5 font-semibold text-risk-safe" : "text-text-primary"}>
        {ok && <span className="h-1.5 w-1.5 rounded-full bg-risk-safe" />}
        {value}
      </span>
    </div>
  );
}
