import { EventEmitter } from "node:events";

/** Simple pub/sub the watcher loop pushes into and the SSE route (/api/stream) reads from. */
export const bus = new EventEmitter();
bus.setMaxListeners(100);

export type GuardianEvent =
  | { type: "tick"; user: string; healthFactorWad: string; status: string; timestamp: string }
  | { type: "decision"; decisionId: string; user: string; action: number; status: string; txHash?: string }
  | { type: "price"; priceWad: string; isDemo: boolean; timestamp: string };

export function emitEvent(event: GuardianEvent) {
  bus.emit("event", event);
}
