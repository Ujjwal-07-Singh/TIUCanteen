"use client";

import { useCallback, useEffect, useState } from "react";
import type { CanteenOverview } from "@/types/canteen";

export function useCanteenStream(initialData?: CanteenOverview | null) {
  const [data, setData] = useState<CanteenOverview | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [connected, setConnected] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/overview", { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as CanteenOverview;
        setData(json);
      }
    } catch {
      // Keep last known snapshot on flaky campus Wi-Fi
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let closed = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let eventSource: EventSource | null = null;

    if (!initialData) {
      void refresh();
    }

    if (typeof EventSource !== "undefined") {
      eventSource = new EventSource("/api/stream");
      eventSource.addEventListener("overview", (event) => {
        if (closed) return;
        try {
          const parsed = JSON.parse((event as MessageEvent).data) as CanteenOverview;
          setData(parsed);
          setLoading(false);
          setConnected(true);
        } catch {
          // Ignore malformed event
        }
      });
      eventSource.onerror = () => {
        if (closed) return;
        setConnected(false);
      };
    }

    // Lightweight fallback poll for serverless / flaky network resilience
    pollTimer = setInterval(() => {
      if (!closed) {
        void refresh();
      }
    }, 10_000);

    return () => {
      closed = true;
      eventSource?.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [initialData, refresh]);

  return { data, loading, connected, refresh };
}
