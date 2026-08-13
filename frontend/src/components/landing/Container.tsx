import type { ReactNode } from "react";
import clsx from "clsx";

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx("mx-auto w-full max-w-[1200px] px-6 lg:px-8", className)}>{children}</div>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="inline-flex items-center gap-2 text-xs font-medium tracking-[0.2em] text-text-secondary uppercase">
      <span className="h-1 w-1 rounded-full bg-flare-orange" />
      {children}
    </div>
  );
}
