"use client";

import { usePosition } from "@/hooks/useGuardian";
import { Card, StatTile } from "./Card";
import { HealthGauge } from "./HealthGauge";
import { StatusBadge } from "./StatusBadge";
import { formatBps, formatUsd, formatWad } from "@/lib/format";

export function PositionOverview({ address }: { address?: string }) {
  const { data, isLoading, error } = usePosition(address);

  if (!address) {
    return (
      <Card title="Position" subtitle="Connect a wallet to view your position">
        <EmptyState />
      </Card>
    );
  }

  if (error) {
    return (
      <Card title="Position">
        <p className="text-sm text-text-muted">
          Contracts not deployed yet, or the backend is unreachable. Check <code className="font-[family-name:var(--font-mono)]">NEXT_PUBLIC_API_BASE</code>.
        </p>
      </Card>
    );
  }

  const pos = data?.position;
  const collateralValueWad = pos ? (BigInt(pos.collateralAmount) * BigInt(pos.priceWad)) / 10n ** 18n : undefined;

  return (
    <Card
      title="Your position"
      subtitle="FXRP / USDx mock market (Coston2)"
      action={pos && <StatusBadge status={pos.status} />}
    >
      {isLoading && !data ? (
        <EmptyState loading />
      ) : (
        <div className="grid gap-6 sm:grid-cols-[176px_1fr]">
          <div className="flex justify-center sm:justify-start">
            <HealthGauge
              healthFactorWad={pos?.healthFactorWad ?? null}
              status={pos?.status ?? "healthy"}
              warningThresholdWad={data?.policy?.warningThresholdWad}
              rescueThresholdWad={data?.policy?.rescueThresholdWad}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <StatTile label="Collateral" value={`${formatWad(pos?.collateralAmount)} mFXRP`} hint={collateralValueWad ? formatUsd(collateralValueWad) : undefined} />
            <StatTile label="Debt" value={`${formatWad(pos?.debtAmount)} mUSDx`} />
            <StatTile label="LTV" value={formatBps(pos?.ltvBps ?? "0")} />
            <StatTile label="Liq. threshold" value={formatBps(pos?.liquidationThresholdBps)} />
          </div>
        </div>
      )}
    </Card>
  );
}

function EmptyState({ loading }: { loading?: boolean }) {
  return (
    <div className="flex h-32 items-center justify-center text-sm text-text-muted">
      {loading ? "Loading position…" : "No wallet connected"}
    </div>
  );
}
