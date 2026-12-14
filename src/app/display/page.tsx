"use client";

import { CheckCircle2, Flame, Monitor, Zap } from "lucide-react";
import { CrowdMeter } from "@/components/CrowdMeter";
import { useCanteenStream } from "@/lib/useCanteenStream";

export default function DisplayBoardPage() {
  const { data, loading, connected } = useCanteenStream();

  const orders = data?.orders ?? [];
  const preparingTokens = orders.filter(
    (o) => o.status === "pending" || o.status === "preparing"
  );
  const readyTokens = orders.filter((o) => o.status === "ready");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-tiu-navy p-5 text-white shadow-sm">
        <div className="flex items-center gap-3">
          <Monitor className="h-7 w-7 text-tiu-saffron" />
          <div>
            <h1 className="text-xl font-extrabold sm:text-2xl">
              TIUCanteen Live Token Board
            </h1>
            <p className="text-xs text-slate-300 sm:text-sm">
              Wait comfortably away from the counter until your token moves to
              Ready for Pickup.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
            connected
              ? "bg-emerald-500/20 text-emerald-200"
              : "bg-amber-500/20 text-amber-200"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              connected ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
          {connected ? "Live Stream" : "Auto-Sync"}
        </span>
      </div>

      {data?.crowd && <CrowdMeter crowd={data.crowd} />}

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Connecting to live token board...
        </div>
      ) : (
        <div
          aria-live="polite"
          className="grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          {/* Preparing Column */}
          <section className="rounded-3xl border-2 border-amber-300 bg-amber-50/60 p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-6 w-6 text-amber-600" />
                <h2 className="text-xl font-extrabold text-amber-950">
                  Preparing ({preparingTokens.length})
                </h2>
              </div>
              <span className="rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-amber-950">
                In Kitchen
              </span>
            </div>

            {preparingTokens.length === 0 ? (
              <p className="rounded-2xl bg-white/80 p-6 text-center text-sm font-medium text-slate-500">
                No orders currently waiting in the kitchen.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {preparingTokens.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-amber-200 bg-white p-4 text-center shadow-sm"
                  >
                    <div className="text-3xl font-black tracking-wider text-slate-900">
                      {order.tokenCode}
                    </div>
                    <div className="mt-1 text-xs font-bold text-amber-800">
                      {order.slotLabel}
                    </div>
                    <div className="mt-1 text-[11px] font-semibold uppercase text-slate-500">
                      {order.status === "preparing" ? "Cooking" : "Queued"}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Ready for Pickup Column */}
          <section className="rounded-3xl border-2 border-emerald-400 bg-emerald-50/70 p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                <h2 className="text-xl font-extrabold text-emerald-950">
                  Ready for Pickup ({readyTokens.length})
                </h2>
              </div>
              <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
                Collect Now
              </span>
            </div>

            {readyTokens.length === 0 ? (
              <p className="rounded-2xl bg-white/80 p-6 text-center text-sm font-medium text-slate-500">
                Ready tokens will appear here in green.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {readyTokens.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl border-2 border-emerald-500 bg-emerald-600 p-4 text-center text-white shadow-md"
                  >
                    <div className="text-3xl font-black tracking-wider sm:text-4xl">
                      {order.tokenCode}
                    </div>
                    <div className="mt-1 text-xs font-bold text-emerald-100">
                      {order.studentName}
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
                      {order.isExpress ? (
                        <>
                          <Zap className="h-3 w-3" />
                          Express Counter
                        </>
                      ) : (
                        "Main Counter"
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
