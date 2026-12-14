import { getCanteenStore } from "@/lib/store";
import type { CanteenOverview } from "@/types/canteen";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const store = getCanteenStore();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (payload: CanteenOverview) => {
        const chunk = `event: overview\ndata: ${JSON.stringify(payload)}\n\n`;
        controller.enqueue(encoder.encode(chunk));
      };

      // Send initial snapshot immediately
      send(store.getOverview());

      const unsubscribe = store.subscribe((overview) => {
        send(overview);
      });

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keep-alive\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 20_000);

      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      });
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
