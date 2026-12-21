"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, QrCode } from "lucide-react";
import { buildTokenMatrix } from "@/lib/qr";

export function TokenBadge({
  tokenCode,
  isExpress,
  qrToken,
  showQr = true,
}: {
  tokenCode: string;
  isExpress: boolean;
  qrToken?: string;
  showQr?: boolean;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!showQr || !qrToken) {
      setQrDataUrl(null);
      return;
    }
    let active = true;
    void QRCode.toDataURL(qrToken, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#0B1F3A", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [qrToken, showQr]);

  async function handleCopyQr() {
    if (!qrToken || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(qrToken);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked
    }
  }

  const matrix = buildTokenMatrix(tokenCode);

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Pickup Token
        </span>
        {isExpress && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
            ⚡ Express Lane
          </span>
        )}
      </div>

      <div className="rounded-xl bg-tiu-navy px-6 py-3 text-4xl font-black tracking-widest text-white sm:text-5xl">
        {tokenCode}
      </div>

      {showQr && (
        <div className="flex flex-col items-center gap-2">
          <div
            aria-label={`Pickup pass QR code for token ${tokenCode}`}
            className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-inner"
          >
            {qrDataUrl ? (
              <Image
                src={qrDataUrl}
                alt={`Verified pickup QR code for token ${tokenCode}`}
                width={176}
                height={176}
                unoptimized
                className="h-44 w-44"
              />
            ) : (
              <svg
                width={132}
                height={132}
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
            )}
          </div>

          {qrToken && (
            <div className="flex flex-col items-center gap-1.5">
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                <QrCode className="h-3.5 w-3.5 text-tiu-blue" aria-hidden="true" />
                Show this QR to counter staff for verified collection
              </p>
              <button
                type="button"
                aria-label="Copy verification QR code"
                onClick={() => void handleCopyQr()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Copied QR Code
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy QR Code
                  </>
                )}
              </button>
              <span className="sr-only" aria-live="polite">
                {copied ? "QR verification code copied to clipboard." : ""}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
