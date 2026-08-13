"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { parseUnits } from "viem";
import { abis, contractAddresses, faucetUrl } from "@/lib/contracts";
import { useTxAction, type TxStatus } from "@/hooks/useTxAction";
import { TxButton } from "./TxButton";
import { Card } from "./Card";
import { api } from "@/lib/api";

const MAX_UINT256 = (1n << 256n) - 1n;

function AmountRow({
  label,
  amount,
  setAmount,
  buttonLabel,
  onSubmit,
  status,
  error,
  disabled,
}: {
  label: string;
  amount: string;
  setAmount: (v: string) => void;
  buttonLabel: string;
  onSubmit: () => void;
  status: TxStatus;
  error?: string | null;
  disabled?: boolean;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-text-secondary">{label}</label>
      <div className="flex gap-2">
        <input
          type="number"
          min="0"
          step="any"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.0"
          className="w-full rounded-xl border border-border-subtle bg-bg-elevated-2 px-3 py-2.5 text-sm text-text-primary outline-none focus:border-flare-orange/60"
        />
        <div className="w-40 shrink-0">
          <TxButton label={buttonLabel} status={status} error={error} onClick={onSubmit} disabled={disabled || !amount} variant="secondary" />
        </div>
      </div>
    </div>
  );
}

export function PositionActions({ address }: { address?: `0x${string}` }) {
  const queryClient = useQueryClient();
  const approveTx = useTxAction();
  const depositTx = useTxAction();
  const borrowTx = useTxAction();
  const repayTx = useTxAction();
  const [faucetStatus, setFaucetStatus] = useState<"idle" | "pending" | "success" | "error">("idle");

  const [depositAmount, setDepositAmount] = useState("");
  const [borrowAmount, setBorrowAmount] = useState("");
  const [repayAmount, setRepayAmount] = useState("");

  const disabled = !address || !contractAddresses.lendingPool || !contractAddresses.mockCollateral || !contractAddresses.mockDebt;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["position", address] });

  async function handleApprove() {
    if (!contractAddresses.mockCollateral || !contractAddresses.mockDebt || !contractAddresses.lendingPool) return;
    await approveTx.run({
      address: contractAddresses.mockCollateral,
      abi: abis.MockERC20,
      functionName: "approve",
      args: [contractAddresses.lendingPool, MAX_UINT256],
    });
    await approveTx.run({
      address: contractAddresses.mockDebt,
      abi: abis.MockERC20,
      functionName: "approve",
      args: [contractAddresses.lendingPool, MAX_UINT256],
    });
  }

  async function handleFaucet() {
    if (!address) return;
    setFaucetStatus("pending");
    try {
      await api.faucet(address);
      setFaucetStatus("success");
    } catch {
      setFaucetStatus("error");
    }
  }

  return (
    <Card title="Manage position" subtitle="Deposit FXRP collateral, borrow against it, or repay — all mock tokens on Coston2">
      <div className="mb-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleFaucet}
          disabled={!address || faucetStatus === "pending"}
          className="rounded-full border border-border-strong px-4 py-2 text-xs font-semibold text-text-primary transition hover:bg-bg-elevated-2 disabled:opacity-50"
        >
          {faucetStatus === "pending" ? "Minting…" : faucetStatus === "success" ? "Minted ✓ (get more anytime)" : "Get demo tokens"}
        </button>
        <a
          href={faucetUrl}
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-border-subtle px-4 py-2 text-xs text-text-secondary transition hover:text-text-primary"
        >
          Need gas? Coston2 faucet ↗
        </a>
        <TxButton label="Approve tokens" status={approveTx.status} error={approveTx.error} onClick={handleApprove} disabled={disabled} variant="secondary" className="w-44" />
      </div>

      <div className="space-y-4">
        <AmountRow
          label="Deposit collateral (mFXRP)"
          amount={depositAmount}
          setAmount={setDepositAmount}
          buttonLabel="Deposit"
          status={depositTx.status}
          error={depositTx.error}
          disabled={disabled}
          onSubmit={() =>
            depositTx
              .run({
                address: contractAddresses.lendingPool!,
                abi: abis.MockLendingPool,
                functionName: "depositCollateral",
                args: [parseUnits(depositAmount || "0", 18)],
              })
              .then(invalidate)
          }
        />
        <AmountRow
          label="Borrow (mUSDx)"
          amount={borrowAmount}
          setAmount={setBorrowAmount}
          buttonLabel="Borrow"
          status={borrowTx.status}
          error={borrowTx.error}
          disabled={disabled}
          onSubmit={() =>
            borrowTx
              .run({
                address: contractAddresses.lendingPool!,
                abi: abis.MockLendingPool,
                functionName: "borrow",
                args: [parseUnits(borrowAmount || "0", 18)],
              })
              .then(invalidate)
          }
        />
        <AmountRow
          label="Repay (mUSDx)"
          amount={repayAmount}
          setAmount={setRepayAmount}
          buttonLabel="Repay"
          status={repayTx.status}
          error={repayTx.error}
          disabled={disabled}
          onSubmit={() =>
            repayTx
              .run({
                address: contractAddresses.lendingPool!,
                abi: abis.MockLendingPool,
                functionName: "repay",
                args: [parseUnits(repayAmount || "0", 18)],
              })
              .then(invalidate)
          }
        />
      </div>
    </Card>
  );
}
