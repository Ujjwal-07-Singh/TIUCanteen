import { getCanteenStore } from "@/lib/store";
import type { CanteenOverview } from "@/types/canteen";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const store = getCanteenStore();
  const encoder = new TextEncoder();
  let onCancel = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let unsubscribe = () => {};
      let heartbeat: ReturnType<typeof setInterval> | null = null;

      const cleanup = () => {
        if (closed) return;
        closed = true;
        request.signal.removeEventListener("abort", cleanup);
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      };

      onCancel = cleanup;

      const send = (payload: CanteenOverview) => {
        if (closed) return;
        try {
          const chunk = `event: overview\ndata: ${JSON.stringify(payload)}\n\n`;
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      // Send initial snapshot immediately
      send(store.getOverview());

      if (!closed) {
        unsubscribe = store.subscribe((overview) => {
          send(overview);
        });

        heartbeat = setInterval(() => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(": keep-alive\n\n"));
          } catch {
            cleanup();
          }
        }, 20_000);

        request.signal.addEventListener("abort", cleanup);
      }
    },
    cancel() {
      onCancel();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
