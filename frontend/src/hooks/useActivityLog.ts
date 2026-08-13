"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { StreamEvent } from "@/lib/types";

export interface ActivityEvent {
  id: string;
  type: StreamEvent["type"];
  raw: StreamEvent;
  receivedAt: number;
}

/** Keeps a rolling client-side log of live SSE events for the activity feed UI. */
export function useActivityLog(limit = 40) {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const counter = useRef(0);

  useEffect(() => {
    const source = new EventSource(api.streamUrl());
    source.onmessage = (event) => {
      try {
        const raw = JSON.parse(event.data) as StreamEvent;
        counter.current += 1;
        setEvents((prev) =>
          [{ id: `${Date.now()}-${counter.current}`, type: raw.type, raw, receivedAt: Date.now() }, ...prev].slice(0, limit)
        );
      } catch {
        // ignore malformed events
      }
    };
    return () => source.close();
  }, [limit]);

  return events;
}
