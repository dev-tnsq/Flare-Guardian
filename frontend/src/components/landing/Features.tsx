import { Container, SectionLabel } from "./Container";

const FEATURES = [
  {
    title: "Private by design",
    detail: "Policy evaluation happens inside a trusted execution environment, not in the open.",
    icon: "lock",
  },
  {
    title: "Autonomous protection",
    detail: "No need to constantly monitor positions — the watcher never sleeps.",
    icon: "radar",
  },
  {
    title: "Pre-authorized actions",
    detail: "Guardian can execute only actions you've explicitly permitted, within limits you set.",
    icon: "check",
  },
  {
    title: "Verifiable execution",
    detail: "Every rescue writes a signed decision and proof reference back on-chain.",
    icon: "shield",
  },
  {
    title: "Multiple rescue strategies",
    detail: "Repay debt, top up collateral, deleverage, or safely unwind — your choice, in order.",
    icon: "layers",
  },
  {
    title: "Flare native",
    detail: "Built around FTSOv2 pricing, FAssets/FXRP, and Flare Confidential Compute.",
    icon: "flare",
  },
];

export function Features() {
  return (
    <section className="border-b border-border-subtle/60 py-24">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <SectionLabel>Infrastructure</SectionLabel>
          <h2 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight md:text-5xl">
            Sophisticated protection,
            <br />
            presented simply.
          </h2>
        </div>

        <div className="mx-auto mt-16 grid max-w-5xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card-surface p-6 transition hover:border-flare-orange/40">
              <FeatureIcon name={f.icon} />
              <h3 className="mt-4 text-sm font-semibold text-text-primary">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">{f.detail}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

function FeatureIcon({ name }: { name: string }) {
  const common = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "#ff6a00", strokeWidth: 1.75 } as const;
  const paths: Record<string, React.ReactNode> = {
    lock: (
      <>
        <rect x="4" y="11" width="16" height="9" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </>
    ),
    radar: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4.5" strokeOpacity="0.5" />
        <path d="M12 12L18 7" />
      </>
    ),
    check: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M8.5 12.5l2.3 2.3L16 10" />
      </>
    ),
    shield: (
      <>
        <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3z" />
      </>
    ),
    layers: (
      <>
        <path d="M12 3l8 4-8 4-8-4 8-4z" />
        <path d="M4 13l8 4 8-4" />
      </>
    ),
    flare: (
      <>
        <path d="M12 2v6M12 16v6M2 12h6M16 12h6" />
        <path d="M12 8a4 4 0 0 1 4 4 4 4 0 0 1-4 4 4 4 0 0 1-4-4 4 4 0 0 1 4-4z" strokeOpacity="0.5" />
      </>
    ),
  };
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border-subtle bg-bg-elevated-2">
      <svg {...common}>{paths[name]}</svg>
    </div>
  );
}
