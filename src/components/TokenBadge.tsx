"use client";

import { buildTokenMatrix } from "@/lib/qr";

export function TokenBadge({
  tokenCode,
  isExpress,
  showQr = true,
}: {
  tokenCode: string;
  isExpress: boolean;
  showQr?: boolean;
}) {
  const matrix = buildTokenMatrix(tokenCode);

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Pickup Token
        </span>
        {isExpress && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
            ⚡ Express Lane
          </span>
        )}
      </div>

      <div className="rounded-xl bg-tiu-navy px-6 py-3 text-4xl font-black tracking-widest text-white sm:text-5xl">
        {tokenCode}
      </div>

      {showQr && (
        <div
          aria-label={`Pickup pass code for token ${tokenCode}`}
          className="rounded-xl border border-slate-200 bg-white p-2.5"
        >
          <svg
            width={108}
            height={108}
            viewBox="0 0 9 9"
            shapeRendering="crispEdges"
            role="img"
            aria-label={`Token ${tokenCode} pickup matrix`}
          >
            <rect width="9" height="9" fill="#ffffff" />
            {matrix.map((row, r) =>
              row.map((filled, c) =>
                filled ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c}
                    y={r}
                    width={1}
                    height={1}
                    fill="#0B1F3A"
                  />
                ) : null
              )
            )}
          </svg>
        </div>
      )}
    </div>
  );
}
