import { Container, SectionLabel } from "./Container";

const PRIVATE_STEPS = [
  { title: "User", detail: "Defines a rescue policy — thresholds, actions, limits." },
  { title: "Flare Guardian", detail: "Watches position health and forwards evaluation requests." },
  { title: "TEE / Confidential Compute", detail: "Loads the policy inside a trusted execution environment." },
  { title: "Policy evaluation", detail: "Chooses the smallest safe action, privately." },
];

const VERIFIABLE_STEPS = [
  { title: "Attestation", detail: "The decision is signed by the attested execution path." },
  { title: "Flare execution", detail: "ExecutionRouter verifies the signature and dispatches the action on-chain." },
];

export function ConfidentialCompute() {
  return (
    <section id="confidential-compute" className="border-b border-border-subtle/60 py-24">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <SectionLabel>Confidential compute</SectionLabel>
          <h2 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight md:text-5xl">
            Your strategy stays private.
            <br />
            <span className="text-gradient-flare">Your protection stays verifiable.</span>
          </h2>
        </div>

        <div className="mx-auto mt-16 grid max-w-5xl gap-6 md:grid-cols-2">
          <div className="card-surface relative p-6 md:p-8">
            <div className="mb-6 flex items-center gap-2">
              <LockIcon />
              <span className="text-xs font-semibold tracking-[0.2em] text-text-secondary uppercase">Private data</span>
            </div>
            <ol className="space-y-6">
              {PRIVATE_STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-strong text-xs font-semibold text-text-secondary">
                      {i + 1}
                    </span>
                    {i < PRIVATE_STEPS.length - 1 && <span className="mt-1 h-full w-px flex-1 bg-border-subtle" />}
                  </div>
                  <div className="pb-2">
                    <div className="text-sm font-semibold text-text-primary">{step.title}</div>
                    <div className="mt-1 text-sm text-text-secondary">{step.detail}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="card-surface card-glow relative p-6 md:p-8">
            <div className="mb-6 flex items-center gap-2">
              <CheckShieldIcon />
              <span className="text-xs font-semibold tracking-[0.2em] text-flare-amber uppercase">Verifiable result</span>
            </div>
            <ol className="space-y-6">
              {VERIFIABLE_STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-flare text-xs font-bold text-black">
                      {PRIVATE_STEPS.length + i + 1}
                    </span>
                    {i < VERIFIABLE_STEPS.length - 1 && <span className="mt-1 h-full w-px flex-1 bg-border-subtle" />}
                  </div>
                  <div className="pb-2">
                    <div className="text-sm font-semibold text-text-primary">{step.title}</div>
                    <div className="mt-1 text-sm text-text-secondary">{step.detail}</div>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-4 rounded-xl border border-border-subtle bg-bg-elevated-2 p-4 text-xs text-text-muted">
              FCC attestation is finishing rollout across Flare. Flare Guardian&apos;s ExecutionRouter already only
              trusts a verified signature over a fixed decision — swapping in native FCC attestation later changes
              nothing downstream.
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a1a1aa" strokeWidth="1.75">
      <rect x="4" y="11" width="16" height="9" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function CheckShieldIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffb000" strokeWidth="1.75">
      <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}
