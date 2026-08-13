import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { config } from "../config.js";

export interface DecisionLogEntry {
  decisionId: string;
  user: string;
  action: number; // GuardianTypes.ActionType
  amount: string; // bigint as string
  healthFactorBefore: string;
  expectedHealthFactorAfter: string;
  status: "signed" | "submitted" | "confirmed" | "rejected" | "failed";
  txHash?: string;
  healthFactorAfter?: string;
  reason?: string;
  createdAt: string;
}

export interface WatcherTickEntry {
  timestamp: string;
  user: string;
  healthFactorWad: string;
  status: "healthy" | "warning" | "critical" | "no-debt";
}

export interface StoreSchema {
  trackedUsers: string[];
  decisions: DecisionLogEntry[];
  ticks: WatcherTickEntry[]; // capped rolling log for the live activity feed
}

const defaultData: StoreSchema = { trackedUsers: [], decisions: [], ticks: [] };

mkdirSync(path.dirname(config.dataFile), { recursive: true });
const adapter = new JSONFile<StoreSchema>(config.dataFile);
export const db = new Low<StoreSchema>(adapter, defaultData);

export async function initStore() {
  await db.read();
  db.data ||= structuredClone(defaultData);
  await db.write();
}

export async function trackUser(address: string) {
  const addr = address.toLowerCase();
  if (!db.data.trackedUsers.includes(addr)) {
    db.data.trackedUsers.push(addr);
    await db.write();
  }
}

export async function untrackUser(address: string) {
  const addr = address.toLowerCase();
  db.data.trackedUsers = db.data.trackedUsers.filter((u) => u !== addr);
  await db.write();
}

export async function recordDecision(entry: DecisionLogEntry) {
  db.data.decisions.unshift(entry);
  db.data.decisions = db.data.decisions.slice(0, 200);
  await db.write();
}

export async function updateDecision(decisionId: string, patch: Partial<DecisionLogEntry>) {
  const entry = db.data.decisions.find((d) => d.decisionId === decisionId);
  if (entry) {
    Object.assign(entry, patch);
    await db.write();
  }
}

export async function recordTick(entry: WatcherTickEntry) {
  db.data.ticks.unshift(entry);
  db.data.ticks = db.data.ticks.slice(0, 500);
  await db.write();
}
