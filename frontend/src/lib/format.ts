export function formatWad(value: string | bigint | null | undefined, decimals = 4): string {
  if (value === null || value === undefined) return "—";
  const n = typeof value === "bigint" ? value : BigInt(value);
  const whole = n / 10n ** 18n;
  const frac = n % 10n ** 18n;
  const fracStr = frac.toString().padStart(18, "0").slice(0, decimals);
  return `${whole.toString()}.${fracStr}`;
}

export function formatHealthFactor(value: string | bigint | null | undefined): string {
  if (value === null || value === undefined) return "∞";
  const n = typeof value === "bigint" ? value : BigInt(value);
  const MAX = (1n << 256n) - 1n;
  if (n === MAX) return "∞";
  return formatWad(n, 3);
}

export function formatUsd(value: string | bigint | null | undefined, decimals = 2): string {
  const formatted = formatWad(value, decimals);
  const [whole, frac] = formatted.split(".");
  const withCommas = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `$${withCommas}${frac ? `.${frac}` : ""}`;
}

export function formatBps(bps: string | number | bigint | null | undefined): string {
  if (bps === null || bps === undefined) return "—";
  const n = Number(bps);
  return `${(n / 100).toFixed(2)}%`;
}

export function shortAddress(address?: string | null): string {
  if (!address) return "—";
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function shortHex(hex?: string | null, lead = 6, tail = 4): string {
  if (!hex) return "—";
  if (hex.length <= lead + tail + 2) return hex;
  return `${hex.slice(0, lead + 2)}…${hex.slice(-tail)}`;
}

export const ACTION_LABELS = ["Repay debt", "Top up collateral", "Partial deleverage", "Safe unwind"] as const;

export function actionLabel(action: number | string): string {
  const i = Number(action);
  return ACTION_LABELS[i] ?? `Action ${action}`;
}

export const STATUS_COLORS: Record<string, string> = {
  healthy: "var(--risk-safe)",
  warning: "var(--risk-warning)",
  critical: "var(--risk-critical)",
  "no-debt": "var(--text-secondary)",
};

export function formatTimestamp(value: string | number): string {
  const ms = typeof value === "number" ? value : Number(value) * (Number(value) < 1e12 ? 1000 : 1);
  return new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
