import type { Hex } from "viem";
import { abis, operatorAccount, operatorWalletClient, publicClient } from "./chain.js";
import { requireDeployed } from "../config.js";
import type { RescueDecision } from "./policyEngine.js";

export interface ExecutionOutcome {
  txHash: Hex;
  healthFactorAfter: bigint;
}

/** Submits a signed RescueDecision to ExecutionRouter.executeRescue() and waits for the receipt.
 * This is the only place in the backend that spends gas / sends a state-changing tx for a rescue —
 * standing in for the "relayer" leg of Flare's threshold-signed-instruction execution pattern. */
export async function executeOnChain(decision: RescueDecision, signature: Hex): Promise<ExecutionOutcome> {
  const c = requireDeployed();

  const decisionTuple = {
    user: decision.user,
    action: decision.action,
    amount: decision.amount,
    healthFactorBefore: decision.healthFactorBefore,
    expectedHealthFactorAfter: decision.expectedHealthFactorAfter,
    decisionId: decision.decisionId,
    deadline: decision.deadline,
  };

  const { request, result } = await publicClient.simulateContract({
    address: c.executionRouter,
    abi: abis.ExecutionRouter,
    functionName: "executeRescue",
    args: [decisionTuple, signature],
    account: operatorAccount,
  });

  const txHash = await operatorWalletClient.writeContract(request);
  await publicClient.waitForTransactionReceipt({ hash: txHash });

  return { txHash, healthFactorAfter: result as bigint };
}
