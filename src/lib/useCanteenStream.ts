"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CanteenOverview } from "@/types/canteen";

export function useCanteenStream(initialData?: CanteenOverview | null) {
  const [data, setData] = useState<CanteenOverview | null>(initialData ?? null);
  const [loading, setLoading] = useState(!initialData);
  const [connected, setConnected] = useState(false);
  const mountedRef = useRef(true);
  const refreshControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      refreshControllerRef.current?.abort();
    };
  }, []);

  const applySnapshot = useCallback((next: CanteenOverview) => {
    if (!mountedRef.current) return;
    setData((prev) => {
      if (
        prev &&
        prev.updatedAt &&
        next.updatedAt &&
        prev.updatedAt > next.updatedAt
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const refresh = useCallback(async () => {
    refreshControllerRef.current?.abort();
    const controller = new AbortController();
    refreshControllerRef.current = controller;
    try {
      const res = await fetch("/api/overview", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.ok && mountedRef.current && !controller.signal.aborted) {
        const json = (await res.json()) as CanteenOverview;
        applySnapshot(json);
      }
    } catch {
      // Keep last known snapshot on flaky campus Wi-Fi
    } finally {
      if (mountedRef.current && refreshControllerRef.current === controller) {
        setLoading(false);
      }
    }
  }, [applySnapshot]);

  useEffect(() => {
    let closed = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let eventSource: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    if (!initialData) {
      void refresh();
    }

    if (typeof EventSource !== "undefined") {
      let backoff = 1_000;

      const connect = () => {
        if (closed || typeof EventSource === "undefined") return;
        // Close any existing EventSource before opening a new one
        eventSource?.close();
        eventSource = new EventSource("/api/stream");
        eventSource.addEventListener("overview", (event) => {
          if (closed) return;
          try {
            const parsed = JSON.parse((event as MessageEvent).data) as CanteenOverview;
            applySnapshot(parsed);
            setLoading(false);
            setConnected(true);
            backoff = 1_000;
          } catch {
            // Ignore malformed event
          }
        });
        eventSource.onopen = () => {
          setConnected(true);
          backoff = 1_000;
        };
        eventSource.onerror = () => {
          if (closed) return;
          setConnected(false);
          try {
            eventSource?.close();
          } catch {}
          eventSource = null;
          // Exponential-backoff reconnect (capped at ~30s) for flaky campus Wi-Fi
          if (reconnectTimer) {
            clearTimeout(reconnectTimer);
            reconnectTimer = null;
          }
          reconnectTimer = setTimeout(() => {
            if (!closed) connect();
          }, backoff);
          backoff = Math.min(backoff * 2, 30_000);
        };
      };

      connect();
    }

    // Lightweight fallback poll for serverless / flaky network resilience
    pollTimer = setInterval(() => {
      if (!closed) {
        void refresh();
      }
    }, 10_000);

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      eventSource?.close();
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [initialData, refresh, applySnapshot]);

  return { data, loading, connected, refresh };
}
