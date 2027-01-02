"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  KeyRound,
  QrCode,
  ShieldAlert,
} from "lucide-react";
import { formatPricePaise } from "@/lib/pricing";
import type { Order } from "@/types/canteen";

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

interface BarcodeDetectorCtor {
  new (options: { formats: string[] }): BarcodeDetectorLike;
}

const STAFF_PIN_STORAGE_KEY = "tiucanteen:staffPin";

export function StaffQrScanner({ onVerified }: { onVerified: () => Promise<void> }) {
  const [staffPin, setStaffPin] = useState("");
  const [qrInput, setQrInput] = useState("");

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STAFF_PIN_STORAGE_KEY);
      if (saved) setStaffPin(saved);
    } catch {
      // sessionStorage unavailable
    }
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
    order?: Order;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const verifyingRef = useRef(false);
  const staffPinRef = useRef(staffPin);

  useEffect(() => {
    staffPinRef.current = staffPin;
  }, [staffPin]);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    void videoRef.current.play().catch(() => {
      // Ignore autoplay interruptions
    });
  }, [cameraActive]);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const verifyPickup = useCallback(
    async (rawQrToken: string) => {
      const cleaned = rawQrToken.trim();
      if (!cleaned || verifyingRef.current) return;
      verifyingRef.current = true;
      setSubmitting(true);
      setResult(null);

      try {
        const res = await fetch("/api/orders/verify-pickup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            qrToken: cleaned,
            staffPin: staffPin.trim(),
          }),
        });
        const payload = (await res.json()) as {
          ok?: boolean;
          order?: Order;
          message?: string;
          error?: string;
        };

        if (!res.ok || !payload.ok) {
          setResult({
            ok: false,
            message:
              payload.error ?? "QR verification failed. Please check the order.",
            order: payload.order,
          });
          return;
        }

        setResult({
          ok: true,
          message: payload.message ?? "Order verified and marked Completed.",
          order: payload.order,
        });
        setQrInput("");
        await onVerified();
      } catch {
        setResult({
          ok: false,
          message: "Network error while verifying pickup QR code.",
        });
      } finally {
        verifyingRef.current = false;
        setSubmitting(false);
      }
    },
    [onVerified, staffPin]
  );

  const verifyPickupRef = useRef(verifyPickup);
  useEffect(() => {
    verifyPickupRef.current = verifyPickup;
  }, [verifyPickup]);

  async function startCamera() {
    setCameraNotice(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setCameraNotice(
        "Camera access is unavailable here. Use a USB scanner or paste the student QR code below."
      );
      return;
    }

    const detectorCtor = (
      window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }
    ).BarcodeDetector;
    if (!detectorCtor) {
      setCameraNotice(
        "Live browser QR detection is not supported in this browser. Paste or scan with a handheld reader below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);

      const detector = new detectorCtor({ formats: ["qr_code"] });
      scanTimerRef.current = setInterval(() => {
        const video = videoRef.current;
        if (!video || video.readyState < 2 || verifyingRef.current) return;
        void detector
          .detect(video)
          .then((codes) => {
            const raw = codes[0]?.rawValue?.trim();
            if (raw) {
              setQrInput(raw);
              stopCamera();
              if (!staffPinRef.current.trim()) {
                setResult({
                  ok: false,
                  message:
                    "QR scanned — enter your Authorized Staff PIN and tap Verify & Complete.",
                });
                return;
              }
              void verifyPickupRef.current(raw);
            }
          })
          .catch(() => {
            // Skip frame errors
          });
      }, 450);
    } catch {
      setCameraNotice(
        "Camera permission denied or unavailable. Paste or scan the QR code below."
      );
      stopCamera();
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || verifyingRef.current) return;
    if (!staffPin.trim()) {
      setResult({
        ok: false,
        message: "Enter your Authorized Staff PIN before verifying pickup.",
      });
      return;
    }
    if (!qrInput.trim()) {
      setResult({
        ok: false,
        message: "Scan or paste the student's QR code to verify pickup.",
      });
      return;
    }
    void verifyPickup(qrInput);
  }

  return (
    <section
      aria-label="Counter QR Pickup Scanner"
      className="rounded-2xl border-2 border-tiu-navy/20 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-tiu-navy text-tiu-saffron">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
              Counter QR Pickup Verification
            </h2>
            <p className="text-xs text-slate-600">
              Authorized staff scan the student&apos;s QR pass — server verifies
              Ready status and blocks duplicate pickups.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => (cameraActive ? stopCamera() : void startCamera())}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition ${
            cameraActive
              ? "bg-rose-100 text-rose-900 hover:bg-rose-200"
              : "bg-tiu-navy text-white hover:bg-tiu-blue"
          }`}
        >
          {cameraActive ? (
            <>
              <CameraOff className="h-4 w-4" aria-hidden="true" />
              Stop Camera
            </>
          ) : (
            <>
              <Camera className="h-4 w-4" aria-hidden="true" />
              Scan with Camera
            </>
          )}
        </button>
      </div>

      {cameraActive && (
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-300 bg-slate-950">
          <video
            ref={videoRef}
            playsInline
            muted
            className="mx-auto max-h-64 w-full object-cover"
          />
        </div>
      )}

      {cameraNotice && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
          {cameraNotice}
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmit}
        className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12"
      >
        <div className="sm:col-span-4">
          <label
            htmlFor="staff-pin-input"
            className="mb-1 flex items-center gap-1 text-xs font-bold text-slate-700"
          >
            <KeyRound className="h-3.5 w-3.5 text-tiu-blue" aria-hidden="true" />
            Authorized Staff PIN
          </label>
          <input
            id="staff-pin-input"
            type="password"
            required
            value={staffPin}
            onChange={(e) => {
              const nextPin = e.target.value;
              setStaffPin(nextPin);
              try {
                window.sessionStorage.setItem(STAFF_PIN_STORAGE_KEY, nextPin);
              } catch {
                // sessionStorage unavailable
              }
            }}
            placeholder="Enter Staff PIN"
            className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm font-bold text-slate-900 placeholder:text-slate-500 focus:border-tiu-navy"
          />
        </div>

        <div className="sm:col-span-5">
          <label
            htmlFor="qr-token-input"
            className="mb-1 block text-xs font-bold text-slate-700"
          >
            Scanned / Pasted Student QR Code
          </label>
          <input
            id="qr-token-input"
            type="text"
            required
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            placeholder="TIUQR1.ord-... (or scan with barcode reader)"
            className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 font-mono text-xs text-slate-900 placeholder:text-slate-500 focus:border-tiu-navy"
          />
        </div>

        <div className="flex items-end sm:col-span-3">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] w-full rounded-xl bg-emerald-700 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-600 disabled:opacity-50"
          >
            {submitting ? "Verifying..." : "Verify & Complete"}
          </button>
        </div>
      </form>

      {result && (
        <div
          role={result.ok ? "status" : "alert"}
          aria-live="polite"
          className={`mt-4 rounded-xl border p-3.5 text-xs ${
            result.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-rose-300 bg-rose-50 text-rose-950"
          }`}
        >
          <div className="flex items-start gap-2 font-extrabold">
            {result.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{result.message}</span>
          </div>

          {result.order && (
            <div className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-[11px] font-semibold text-slate-800">
              <span>
                #{result.order.tokenCode} • {result.order.studentName} (
                {result.order.studentId}) •{" "}
                {formatPricePaise(result.order.totalPaise)}
              </span>
              <div className="mt-1 text-slate-600">
                {result.order.items
                  .map((i) => `${i.quantity}× ${i.name}`)
                  .join(", ")}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
