"use client";

import clsx from "clsx";
import type { TxStatus } from "@/hooks/useTxAction";

const STATUS_LABEL: Record<TxStatus, string | null> = {
  idle: null,
  pending: "Confirm in wallet…",
  confirming: "Confirming on Coston2…",
  success: "Confirmed ✓",
  error: null,
};

export function TxButton({
  label,
  status,
  error,
  onClick,
  disabled,
  variant = "primary",
  className,
}: {
  label: string;
  status: TxStatus;
  error?: string | null;
  onClick: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
}) {
  const busy = status === "pending" || status === "confirming";
  const statusLabel = STATUS_LABEL[status];

  return (
    <div className={className}>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        className={clsx(
          "w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
          variant === "primary" && "bg-gradient-flare text-black hover:opacity-90",
          variant === "secondary" && "border border-border-strong text-text-primary hover:bg-bg-elevated-2",
          variant === "danger" && "border border-risk-critical/50 text-risk-critical hover:bg-risk-critical/10"
        )}
      >
        {busy ? statusLabel : label}
      </button>
      {status === "success" && !busy && <p className="mt-1.5 text-xs text-risk-safe">Confirmed ✓</p>}
      {status === "error" && error && <p className="mt-1.5 text-xs text-risk-critical">{error.slice(0, 140)}</p>}
    </div>
  );
}
