export interface PositionResponse {
  address: string;
  position: {
    collateralAmount: string;
    debtAmount: string;
    priceWad: string;
    liquidationThresholdBps: string;
    healthFactorWad: string | null;
    ltvBps: string;
    status: "healthy" | "warning" | "critical" | "no-debt";
  };
  policy: {
    warningThresholdWad: string;
    rescueThresholdWad: string;
    maxActionSizeBps: string;
    slippageLimitBps: string;
    emergencyFallback: number;
    active: boolean;
  };
  reserves: {
    debtReserve: string;
    collateralReserve: string;
  };
}

export interface PositionSummary {
  collateralAmount: string;
  debtAmount: string;
  collateralValueWad: string;
  debtValueWad: string;
  healthFactorWad: string;
  ltvBps: string;
  status: string;
}

export interface SimulationResult {
  before: PositionSummary;
  after: PositionSummary;
  action: number;
  actionLabel: string;
  amount: string;
  estimatedSlippageBps: string;
  estimatedProceedsWad: string;
  liquidationAvoided: boolean;
  reason: string;
}

export interface SimulationNone {
  none: true;
  reason: string;
  before: PositionSummary;
}

export interface ProofRecord {
  user: string;
  action: number;
  amount: string;
  healthFactorBefore: string;
  healthFactorAfter: string;
  decisionId: string;
  attesterSignature: string;
  attester: string;
  blockNumber: string;
  timestamp: string;
}

export interface DecisionLogEntry {
  decisionId: string;
  user: string;
  action: number;
  amount: string;
  healthFactorBefore: string;
  expectedHealthFactorAfter: string;
  status: "signed" | "submitted" | "confirmed" | "rejected" | "failed";
  txHash?: string;
  healthFactorAfter?: string;
  reason?: string;
  createdAt: string;
}

export interface BacktestPoint {
  timestamp: number;
  priceWad: string;
  healthFactorWad: string;
  status: string;
  rescueWouldTrigger: boolean;
}

export interface BacktestResult {
  source: "coingecko-xrp-usd" | "synthetic-scripted-crash";
  points: BacktestPoint[];
}

export interface EvaluateResult {
  triggered: boolean;
  reason?: string;
  decisionId?: string;
  txHash?: string;
  healthFactorAfter?: string;
}

export interface HealthResponse {
  ok: boolean;
  deployed: boolean;
  chainId: number;
  watchIntervalMs: number;
}

export type StreamEvent =
  | { type: "tick"; user: string; healthFactorWad: string; status: string; timestamp: string }
  | { type: "decision"; decisionId: string; user: string; action: number; status: string; txHash?: string }
  | { type: "price"; priceWad: string; isDemo: boolean; timestamp: string };
