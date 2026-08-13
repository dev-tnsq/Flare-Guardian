"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { keccak256, parseUnits, stringToHex } from "viem";
import { usePosition } from "@/hooks/useGuardian";
import { abis, contractAddresses } from "@/lib/contracts";
import { useTxAction } from "@/hooks/useTxAction";
import { TxButton } from "./TxButton";
import { Card } from "./Card";
import { ACTION_LABELS } from "@/lib/format";

const inputClass =
  "w-full rounded-xl border border-border-subtle bg-bg-elevated-2 px-3 py-[0.55rem] text-sm text-text-primary outline-none focus:border-flare-orange/60";

export function PolicyPanel({ address }: { address?: `0x${string}` }) {
  const { data } = usePosition(address);
  const queryClient = useQueryClient();
  const saveTx = useTxAction();
  const toggleTx = useTxAction();

  const [warning, setWarning] = useState("1.30");
  const [rescue, setRescue] = useState("1.18");
  const [maxActionPct, setMaxActionPct] = useState("25");
  const [slippagePct, setSlippagePct] = useState("1");
  const [fallbackAction, setFallbackAction] = useState(3); // SAFE_UNWIND

  const policy = data?.policy;
  const hasPolicy = policy ? BigInt(policy.rescueThresholdWad) > 0n : false;

  // Load the on-chain policy into the form the first time it arrives, without an effect:
  // adjust state during render (React's documented pattern for "sync state from a prop"),
  // guarded so it only fires once per distinct policy snapshot instead of on every render.
  const policyKey =
    hasPolicy && policy
      ? `${policy.warningThresholdWad}-${policy.rescueThresholdWad}-${policy.maxActionSizeBps}-${policy.slippageLimitBps}-${policy.emergencyFallback}`
      : null;
  const [loadedPolicyKey, setLoadedPolicyKey] = useState<string | null>(null);
  if (policy && policyKey && policyKey !== loadedPolicyKey) {
    setLoadedPolicyKey(policyKey);
    setWarning((Number(policy.warningThresholdWad) / 1e18).toString());
    setRescue((Number(policy.rescueThresholdWad) / 1e18).toString());
    setMaxActionPct((Number(policy.maxActionSizeBps) / 100).toString());
    setSlippagePct((Number(policy.slippageLimitBps) / 100).toString());
    setFallbackAction(Number(policy.emergencyFallback));
  }

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["position", address] });

  function policyHash() {
    // Stand-in commitment for the fuller private rule set a real FCC build would evaluate
    // (preferred action order, multi-condition triggers, etc). Deterministic from the
    // public bounds so it's reproducible for the demo, not just random.
    const payload = JSON.stringify({ warning, rescue, maxActionPct, slippagePct, fallbackAction, v: 1 });
    return keccak256(stringToHex(payload));
  }

  async function handleSave() {
    if (!contractAddresses.policyRegistry) return;
    const args = [
      parseUnits(warning || "0", 18),
      parseUnits(rescue || "0", 18),
      Math.round(Number(maxActionPct) * 100),
      Math.round(Number(slippagePct) * 100),
      fallbackAction,
      policyHash(),
    ] as const;

    await saveTx.run({
      address: contractAddresses.policyRegistry,
      abi: abis.PolicyRegistry,
      functionName: hasPolicy ? "updatePolicy" : "createPolicy",
      args,
    });
    invalidate();
  }

  async function handleToggle() {
    if (!contractAddresses.policyRegistry || !policy) return;
    await toggleTx.run({
      address: contractAddresses.policyRegistry,
      abi: abis.PolicyRegistry,
      functionName: "setActive",
      args: [!policy.active],
    });
    invalidate();
  }

  const disabled = !address || !contractAddresses.policyRegistry;

  return (
    <Card
      title="Rescue policy"
      subtitle={hasPolicy ? "Editing your active policy" : "No policy yet — create one to activate Guardian"}
      action={
        hasPolicy && (
          <TxButton
            label={policy?.active ? "Disable Guardian" : "Enable Guardian"}
            status={toggleTx.status}
            error={toggleTx.error}
            onClick={handleToggle}
            disabled={disabled}
            variant={policy?.active ? "danger" : "secondary"}
            className="w-40"
          />
        )
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Warning threshold (HF)">
          <input value={warning} onChange={(e) => setWarning(e.target.value)} type="number" step="0.01" className={inputClass} />
        </Field>
        <Field label="Rescue threshold (HF)">
          <input value={rescue} onChange={(e) => setRescue(e.target.value)} type="number" step="0.01" className={inputClass} />
        </Field>
        <Field label="Max action size (% of debt/collateral)">
          <input value={maxActionPct} onChange={(e) => setMaxActionPct(e.target.value)} type="number" step="1" className={inputClass} />
        </Field>
        <Field label="Slippage limit (%)">
          <input value={slippagePct} onChange={(e) => setSlippagePct(e.target.value)} type="number" step="0.1" className={inputClass} />
        </Field>
        <div className="col-span-2">
          <Field label="Emergency fallback action">
            <select value={fallbackAction} onChange={(e) => setFallbackAction(Number(e.target.value))} className={inputClass}>
              {ACTION_LABELS.map((label, i) => (
                <option key={label} value={i}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      <TxButton
        label={hasPolicy ? "Update policy" : "Create policy & activate Guardian"}
        status={saveTx.status}
        error={saveTx.error}
        onClick={handleSave}
        disabled={disabled}
        className="mt-5"
      />
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-text-secondary">{label}</span>
      {children}
    </label>
  );
}
