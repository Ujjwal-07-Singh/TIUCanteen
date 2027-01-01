"use client";

import { CheckCircle2, Clock, Flame, Monitor, Zap } from "lucide-react";
import { CrowdMeter } from "@/components/CrowdMeter";
import { useLanguage } from "@/components/LanguageContext";
import { useCanteenStream } from "@/lib/useCanteenStream";

export default function DisplayBoardPage() {
  const { t } = useLanguage();
  const { data, loading, connected } = useCanteenStream();

  const orders = data?.orders ?? [];
  const preparingTokens = orders
    .filter((o) => o.status === "pending" || o.status === "preparing")
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "preparing" ? -1 : 1;
      }
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  const readyTokens = orders
    .filter((o) => o.status === "ready")
    .sort(
      (a, b) =>
        new Date(a.readyAt ?? a.createdAt).getTime() -
        new Date(b.readyAt ?? b.createdAt).getTime()
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-tiu-navy p-5 text-white shadow-sm">
        <div className="flex items-center gap-3">
          <Monitor className="h-7 w-7 text-tiu-saffron shrink-0" aria-hidden="true" />
          <div>
            <h1 className="text-xl font-extrabold sm:text-2xl">
              {t.display.title}
            </h1>
            <p className="text-xs text-slate-200 sm:text-sm">
              {t.display.subtitle}
            </p>
          </div>
        </div>

        <span
          role="status"
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
            connected
              ? "bg-emerald-500/25 text-emerald-100"
              : "bg-amber-500/25 text-amber-100"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              connected ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
          {connected ? t.display.liveStream : t.display.autoSync}
        </span>
      </div>

      {data?.crowd && <CrowdMeter crowd={data.crowd} />}

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
          {t.display.connecting}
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
                <Flame className="h-6 w-6 text-amber-700 shrink-0" aria-hidden="true" />
                <h2 className="text-xl font-extrabold text-amber-950">
                  {t.display.preparingTitle} ({preparingTokens.length})
                </h2>
              </div>
              <span className="rounded-full bg-amber-200 px-3 py-1 text-xs font-bold text-amber-950">
                {t.display.inKitchen}
              </span>
            </div>

            {preparingTokens.length === 0 ? (
              <p className="rounded-2xl bg-white/80 p-6 text-center text-sm font-medium text-slate-600">
                {t.display.noPreparing}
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
                    <div className="mt-1 text-xs font-bold text-amber-900">
                      {order.slotLabel}
                    </div>
                    <div className="mt-1 inline-flex items-center justify-center gap-1 text-xs font-semibold uppercase text-slate-600">
                      {order.status === "preparing" ? (
                        <Flame className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-sky-700 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {order.status === "preparing"
                          ? t.display.cooking
                          : t.display.queued}
                      </span>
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
                <CheckCircle2 className="h-6 w-6 text-emerald-700 shrink-0" aria-hidden="true" />
                <h2 className="text-xl font-extrabold text-emerald-950">
                  {t.display.readyTitle} ({readyTokens.length})
                </h2>
              </div>
              <span className="rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white">
                {t.display.collectNow}
              </span>
            </div>

            {readyTokens.length === 0 ? (
              <p className="rounded-2xl bg-white/80 p-6 text-center text-sm font-medium text-slate-600">
                {t.display.noReady}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {readyTokens.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl border-2 border-emerald-700 bg-emerald-700 p-4 text-center text-white shadow-md"
                  >
                    <div className="text-3xl font-black tracking-wider sm:text-4xl">
                      {order.tokenCode}
                    </div>
                    <div className="mt-1 text-xs font-bold text-emerald-50">
                      {order.studentName}
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
                      {order.isExpress ? (
                        <>
                          <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {t.display.expressCounter}
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {t.display.readyMainCounter}
                        </>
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
