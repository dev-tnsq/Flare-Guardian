import { Container, SectionLabel } from "./Container";

const WITHOUT = ["Market moves", "Health factor falls", "User doesn't react", "Liquidation"];
const WITH = ["Market moves", "Risk detected", "Private policy evaluation", "Rescue executed", "Position survives"];

export function RiskComparison() {
  return (
    <section id="how-it-works" className="border-b border-border-subtle/60 py-24">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <SectionLabel>Why it matters</SectionLabel>
          <h2 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight md:text-5xl">
            The same market move.
            <br />
            Two very different outcomes.
          </h2>
        </div>

        <div className="mx-auto mt-16 grid max-w-4xl gap-6 md:grid-cols-2">
          <div className="card-surface p-6 md:p-8">
            <div className="mb-6 text-xs font-semibold tracking-[0.2em] text-risk-critical uppercase">Without Guardian</div>
            <Flow steps={WITHOUT} color="#ff2f5f" endBad />
          </div>

          <div className="card-surface card-glow p-6 md:p-8">
            <div className="mb-6 text-xs font-semibold tracking-[0.2em] text-risk-safe uppercase">With Guardian</div>
            <Flow steps={WITH} color="#10b981" endBad={false} />
          </div>
        </div>
      </Container>
    </section>
  );
}

function Flow({ steps, color, endBad }: { steps: string[]; color: string; endBad: boolean }) {
  return (
    <ol className="space-y-0">
      {steps.map((step, i) => {
        const isLast = i === steps.length - 1;
        return (
          <li key={step} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span
                className="flex h-3 w-3 shrink-0 rounded-full"
                style={{ background: isLast ? color : "#3f3f46", boxShadow: isLast ? `0 0 12px ${color}` : "none" }}
              />
              {!isLast && <span className="my-1 h-8 w-px flex-1 bg-border-subtle" />}
            </div>
            <div className={isLast ? "-mt-0.5 pb-2 text-base font-bold" : "-mt-0.5 pb-2 text-sm text-text-secondary"} style={isLast ? { color } : undefined}>
              {step.toUpperCase()}
              {isLast && endBad && <div className="mt-1 text-xs font-normal text-text-muted">Forced, public, worst execution price.</div>}
              {isLast && !endBad && <div className="mt-1 text-xs font-normal text-text-muted">Automatic, private, bounded by your policy.</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
