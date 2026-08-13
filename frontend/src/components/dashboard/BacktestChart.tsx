"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ValueType } from "recharts/types/component/DefaultTooltipContent";
import { useBacktest, usePosition } from "@/hooks/useGuardian";
import { Card } from "./Card";

export function BacktestChart({ address }: { address?: `0x${string}` }) {
  const { data: pos } = usePosition(address);
  const { data, isLoading } = useBacktest(address, 14);

  const points =
    data?.points?.map((p) => ({
      time: new Date(p.timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      hf: Math.min(Number(p.healthFactorWad) / 1e18, 3),
      critical: p.rescueWouldTrigger,
    })) ?? [];

  const rescueHf = pos?.policy ? Number(pos.policy.rescueThresholdWad) / 1e18 : 1.18;
  const warningHf = pos?.policy ? Number(pos.policy.warningThresholdWad) / 1e18 : 1.3;

  return (
    <Card
      title="Backtest"
      subtitle={
        data
          ? data.source === "coingecko-xrp-usd"
            ? "Replayed against recent live XRP/USD price history, rescaled to your position"
            : "Live price history unreachable — showing a synthetic scripted crash scenario"
          : "Loading price history…"
      }
    >
      {isLoading || points.length === 0 ? (
        <div className="flex h-56 items-center justify-center text-sm text-text-muted">
          {isLoading ? "Loading backtest…" : "No data"}
        </div>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="#27272a" strokeDasharray="3 3" />
              <XAxis dataKey="time" stroke="#52525b" fontSize={11} tickLine={false} axisLine={{ stroke: "#27272a" }} />
              <YAxis stroke="#52525b" fontSize={11} tickLine={false} axisLine={{ stroke: "#27272a" }} domain={[0, 3]} />
              <Tooltip
                contentStyle={{ background: "#0b0b0d", border: "1px solid #27272a", borderRadius: 8, fontSize: 12 }}
                labelStyle={{ color: "#a1a1aa" }}
                formatter={(value?: ValueType) => [Number(Array.isArray(value) ? value[0] : value ?? 0).toFixed(3), "Health factor"]}
              />
              <ReferenceLine y={1} stroke="#ff2f5f" strokeDasharray="4 4" label={{ value: "Liquidation", fill: "#ff2f5f", fontSize: 10, position: "insideTopRight" }} />
              <ReferenceLine y={rescueHf} stroke="#ffb000" strokeDasharray="3 5" label={{ value: "Rescue", fill: "#ffb000", fontSize: 10, position: "insideTopRight" }} />
              <ReferenceLine y={warningHf} stroke="#3f3f46" strokeDasharray="2 4" />
              <Line type="monotone" dataKey="hf" stroke="#ff6a00" strokeWidth={2.5} dot={{ r: 2, fill: "#ff6a00" }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
