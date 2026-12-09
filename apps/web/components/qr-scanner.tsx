"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, AlertCircle } from "lucide-react";

import { Button } from "@/components/ui";

export function QrScanner({
  onScan,
  onClose,
  railLabel = "national QR",
}: {
  onScan: (value: string) => void;
  onClose?: () => void;
  railLabel?: string;
}) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(
    null,
  );

  useEffect(() => {
    if (!active) return;

    let cancelled = false;

    async function start() {
      try {
        const mod = await import("html5-qrcode");
        const Html5Qrcode = mod.Html5Qrcode;
        const scanner = new Html5Qrcode("tulay-qr-reader", { verbose: false });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          async (decodedText: string) => {
            if (cancelled) return;
            await scanner.stop().catch(() => undefined);
            scanner.clear();
            scannerRef.current = null;
            setActive(false);
            onScan(decodedText);
            onClose?.();
          },
          () => undefined,
        );
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Camera access failed. Paste the QR string instead.",
        );
        setActive(false);
      }
    }

    start();

    return () => {
      cancelled = true;
      const scanner = scannerRef.current;
      scannerRef.current = null;
      scanner?.stop().catch(() => undefined);
      scanner?.clear();
    };
  }, [active, onScan, onClose]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={active ? "secondary" : "primary"}
          onClick={() => {
            setError(null);
            setActive((value) => !value);
          }}
        >
          {active ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
          {active ? "Stop camera" : "Scan with camera"}
        </Button>
        <span className="text-[11px] text-muted-foreground">
          Point the rear camera at the {railLabel} code. No image leaves the
          browser.
        </span>
      </div>

      {active ? (
        <div
          id="tulay-qr-reader"
          className="min-h-[260px] overflow-hidden rounded-2xl border border-border bg-black/90"
        />
      ) : null}

      {error ? (
        <p className="flex items-start gap-2 rounded-xl border border-warning/20 bg-warning/5 p-3 text-xs leading-5 text-warning">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
