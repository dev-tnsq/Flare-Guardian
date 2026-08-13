"use client";

import { formatHealthFactor } from "@/lib/format";

const STATUS_COLOR: Record<string, string> = {
  healthy: "#10b981",
  warning: "#ffb000",
  critical: "#ff2f5f",
  "no-debt": "#52525b",
};

const DISPLAY_MAX = 2; // ring completes at HF = 2.0

export function HealthGauge({
  healthFactorWad,
  status,
  warningThresholdWad,
  rescueThresholdWad,
  size = 176,
}: {
  healthFactorWad: string | null;
  status: string;
  warningThresholdWad?: string;
  rescueThresholdWad?: string;
  size?: number;
}) {
  const radius = size / 2 - 12;
  const circumference = 2 * Math.PI * radius;
  const hfNumber = healthFactorWad ? Math.min(Number(BigInt(healthFactorWad)) / 1e18, DISPLAY_MAX) : DISPLAY_MAX;
  const progress = healthFactorWad ? Math.min(hfNumber / DISPLAY_MAX, 1) : 1;
  const color = STATUS_COLOR[status] ?? STATUS_COLOR.healthy;

  const tick = (thresholdWad?: string) => {
    if (!thresholdWad) return null;
    const v = Math.min(Number(BigInt(thresholdWad)) / 1e18 / DISPLAY_MAX, 1);
    const angle = -90 + v * 360;
    const rad = (angle * Math.PI) / 180;
    const cx = size / 2 + radius * Math.cos(rad);
    const cy = size / 2 + radius * Math.sin(rad);
    return <circle cx={cx} cy={cy} r={3} fill="#f5f5f5" opacity={0.6} />;
  };

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#27272a" strokeWidth={10} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          style={{ transition: "stroke-dashoffset 0.6s ease, stroke 0.3s ease" }}
        />
        <g className="rotate-90" style={{ transformOrigin: "center" }}>
          {tick(warningThresholdWad)}
          {tick(rescueThresholdWad)}
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="mono-figures text-3xl font-bold" style={{ color }}>
          {formatHealthFactor(healthFactorWad)}
        </span>
        <span className="mt-1 text-[10px] font-semibold tracking-[0.2em] text-text-muted uppercase">Health factor</span>
      </div>
    </div>
  );
}
