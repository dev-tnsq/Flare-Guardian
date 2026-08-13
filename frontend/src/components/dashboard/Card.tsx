import type { ReactNode } from "react";
import clsx from "clsx";

export function Card({
  title,
  subtitle,
  action,
  children,
  className,
  glow,
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  glow?: boolean;
}) {
  return (
    <div className={clsx("card-surface p-5 md:p-6", glow && "card-glow", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            {title && <h3 className="text-sm font-semibold text-text-primary">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export function StatTile({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-border-subtle bg-bg-elevated-2 p-4">
      <div className="text-[11px] font-semibold tracking-[0.15em] text-text-muted uppercase">{label}</div>
      <div className="mono-figures mt-1.5 text-xl font-semibold text-text-primary">{value}</div>
      {hint && <div className="mt-1 text-xs text-text-secondary">{hint}</div>}
    </div>
  );
}
