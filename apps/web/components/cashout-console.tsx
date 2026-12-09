"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  QrCode,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

import { Badge, Button, Card, Divider, Field, Input, Spinner, Stat } from "@/components/ui";
import { FlowSteps } from "@/components/flow-steps";
import { QrScanner } from "@/components/qr-scanner";
import { DEMO_QR } from "@/lib/demo";
import { formatDate, formatPhp, formatRate, formatUsdc, shortAddress, statusTone } from "@/lib/format";
import type { PayoutView, QuoteView } from "@/lib/types";

const isDemo = process.env.NEXT_PUBLIC_TULAY_DEMO !== "0";

export function CashoutConsole() {
  const [qrString, setQrString] = useState(DEMO_QR);
  const [amountPhp, setAmountPhp] = useState(isDemo ? 17_250 : 1_000);
  const [showScanner, setShowScanner] = useState(false);
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [payout, setPayout] = useState<PayoutView | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function getQuote() {
    setError(null);
    setNotice(null);
    setPayout(null);
    setQuoteLoading(true);

    try {
      const response = await fetch("/api/remittance/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrString, amountPhp }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        quote?: QuoteView;
        error?: string;
        hint?: string;
      };

      if (!response.ok || !payload.quote) {
        throw new Error(payload.error ?? payload.hint ?? "Quote failed.");
      }

      setQuote(payload.quote);
      setNotice(
        payload.quote.simulated
          ? "Simulated quote. No PHP or USDC moved."
          : "Quote locked by Gaian. Place the order within 120 seconds.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Quote failed.");
    } finally {
      setQuoteLoading(false);
    }
  }

  async function cashOut() {
    setError(null);
    setNotice(null);
    setPayoutLoading(true);

    try {
      const response = await fetch("/api/remittance/settle-qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrString,
          amountPhp,
          waitForCompletion: true,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        payout?: PayoutView;
        simulated?: boolean;
        fallbackReason?: string;
        error?: string;
        hint?: string;
      };

      if (!response.ok || !payload.payout) {
        throw new Error(payload.error ?? payload.hint ?? "Cash-out failed.");
      }

      setPayout(payload.payout);
      setNotice(
        payload.fallbackReason ??
          (payload.simulated
            ? "Simulated payout. This is not a real PHP settlement."
            : "Gaian order completed. PHP settled to the scanned wallet."),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cash-out failed.");
    } finally {
      setPayoutLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <Badge tone="info">Recipient side</Badge>
          <h1 className="mt-5 max-w-2xl font-serif text-4xl leading-tight tracking-[-0.03em] sm:text-5xl">
            Scan a QR. Get pesos.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
            Paste a Maya, GCash or QR Ph payload, lock a PHP quote, and watch
            Gaian move the payout through its on-chain Stellar settlement flow.
            No exchange account. No bank branch.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card/70 p-4 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">
            {isDemo ? "Demo QR" : "Live QR"}
          </p>
          <p className="mt-1">
            {isDemo
              ? "The sample Maya payload is prefilled. Simulated results are marked."
              : "Use a real sandbox QR from your Gaian tenant."}
          </p>
        </div>
      </div>

      <FlowSteps
        className="mt-9"
        steps={[
          {
            label: "QR",
            detail: "Scan or paste",
            status: qrString ? "done" : "current",
          },
          {
            label: "Quote",
            detail: "PHP rate and fees",
            status: quote ? "done" : qrString ? "current" : "todo",
          },
          {
            label: "Order",
            detail: "Gaian on-chain",
            status: payout ? "done" : quote ? "current" : "todo",
          },
          {
            label: "Settled",
            detail: "PHP to wallet",
            status: payout?.completed ? "done" : payout ? "current" : "todo",
          },
        ]}
      />

      <div className="mt-9 grid gap-6 lg:grid-cols-[1.03fr_0.97fr]">
        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  1 · The QR
                </p>
                <h2 className="mt-2 font-serif text-2xl">What did they scan?</h2>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                <QrCode className="h-5 w-5" />
              </span>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setQrString(DEMO_QR);
                  setNotice("Demo Maya QR loaded.");
                }}
              >
                Use demo Maya QR
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setShowScanner((value) => !value)}
              >
                <ScanLine className="h-4 w-4" />
                {showScanner ? "Hide camera" : "Open camera"}
              </Button>
            </div>

            {showScanner ? (
              <div className="mt-4">
                <QrScanner
                  onScan={(value) => {
                    setQrString(value);
                    setShowScanner(false);
                    setNotice("QR captured from the camera.");
                  }}
                  onClose={() => setShowScanner(false)}
                />
              </div>
            ) : null}

            <Field
              label="QR payload"
              hint="Maya / GCash / QR Ph string"
              className="mt-5"
            >
              <textarea
                value={qrString}
                onChange={(event) => setQrString(event.target.value)}
                rows={4}
                spellCheck={false}
                className="w-full rounded-xl border border-border bg-white/70 px-3 py-3 font-mono text-[11px] leading-5 text-foreground outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
              />
            </Field>

            <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <Field label="Amount to receive" hint="PHP">
                <div className="relative">
                  <Input
                    type="number"
                    min={1}
                    step="0.01"
                    value={amountPhp}
                    onChange={(event) => setAmountPhp(Number(event.target.value))}
                    className="pr-12 font-mono"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase text-muted-foreground">
                    PHP
                  </span>
                </div>
              </Field>
              <Button
                type="button"
                variant="secondary"
                onClick={getQuote}
                disabled={quoteLoading || payoutLoading}
              >
                {quoteLoading ? <Spinner /> : <CircleDollarSign className="h-4 w-4" />}
                Get quote
              </Button>
            </div>

            <Button
              type="button"
              size="lg"
              className="mt-4 w-full"
              onClick={cashOut}
              disabled={payoutLoading || quoteLoading || amountPhp <= 0}
            >
              {payoutLoading ? <Spinner /> : <Banknote className="h-4 w-4" />}
              {payoutLoading ? "Settling PHP…" : "Cash out to QR"}
              {!payoutLoading ? <ArrowRight className="h-4 w-4" /> : null}
            </Button>

            {error ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/5 p-3 text-xs leading-5 text-danger">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </p>
            ) : null}
            {notice ? (
              <p className="mt-3 rounded-xl border border-info/20 bg-info/5 p-3 text-xs leading-5 text-info">
                {notice}
              </p>
            ) : null}
          </Card>

          {quote ? (
            <Card className="p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Locked quote
                  </p>
                  <h2 className="mt-2 font-serif text-2xl">
                    {formatPhp(quote.fiatAmount)}
                  </h2>
                </div>
                <Badge tone="info">
                  <Clock className="h-3.5 w-3.5" />
                  120s
                </Badge>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 rounded-2xl border border-border bg-background/60 p-4 sm:grid-cols-3">
                <Stat label="FX rate" value={`${formatRate(quote.exchangeRate)} PHP`} />
                <Stat
                  label="Settlement"
                  value={`${formatUsdc(Number(quote.settlementAmount))} USDC`}
                  detail={`Fee $${quote.protocolFeeUsd}`}
                />
                <Stat label="Route" value={quote.qrInfo.qrProvider} detail={quote.qrInfo.accountNumber} />
              </div>

              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                Beneficiary: {quote.qrInfo.beneficiaryName}. Expires{" "}
                {formatDate(quote.expiresAt)}. A Gaian quote is single-use; if it
                expires, request a fresh one before placing the order.
              </p>
              <Badge tone={quote.simulated ? "warning" : "success"} className="mt-4">
                {quote.simulated ? "Simulated quote" : "Gaian sandbox quote"}
              </Badge>
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Cash-out receipt
                </p>
                <h2 className="mt-2 font-serif text-2xl">
                  {payout ? formatPhp(Number(payout.phpAmount)) : "Waiting for a QR"}
                </h2>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-success/10 text-success">
                <ReceiptText className="h-5 w-5" />
              </span>
            </div>

            {payout ? (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusTone(payout.statusLabel)}>
                    {payout.statusLabel}
                  </Badge>
                  <Badge tone={payout.simulated ? "warning" : "success"}>
                    {payout.simulated ? "Simulated" : "Live sandbox"}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 rounded-2xl border border-border bg-background/60 p-4">
                  <Stat label="Received" value={formatPhp(Number(payout.phpAmount))} />
                  <Stat label="FX" value={`${formatRate(payout.fxRate)} PHP`} />
                  <Stat
                    label="USDC settled"
                    value={`${formatUsdc(Number(payout.settlementAmount))} USDC`}
                  />
                  <Stat label="To" value={payout.merchantOrBankName} />
                </div>

                <div className="space-y-2.5">
                  {payout.steps.map((step) => (
                    <div
                      key={step.key}
                      className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] ${
                            step.status === "done"
                              ? "bg-success text-white"
                              : step.status === "current"
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {step.status === "done" ? "✓" : step.status === "current" ? "·" : ""}
                        </span>
                        <span className="text-xs font-medium text-foreground">
                          {step.label}
                        </span>
                      </div>
                      {step.status === "current" ? (
                        <Clock className="h-3.5 w-3.5 text-warning" />
                      ) : null}
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-success" />
                  Order {shortAddress(payout.orderId, 6)} ·{" "}
                  {payout.simulated ? "No money moved" : "Sandbox settlement"}
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-dashed border-border bg-background/40 p-6 text-center">
                <Smartphone className="mx-auto h-7 w-7 text-muted-foreground/60" />
                <p className="mt-3 text-sm font-medium text-foreground">
                  The recipient sees this
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  A PHP amount, the FX rate, the QR provider, and a settlement
                  timeline. No seed phrase, no exchange account.
                </p>
              </div>
            )}
          </Card>

          <div className="rounded-2xl border border-border bg-card/50 p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              How the money moves
            </p>
            <div className="mt-3 space-y-3 text-xs leading-5 text-muted-foreground">
              <p className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                Gaian quotes PHP, then places an on-chain Stellar order. The
                quote is single-use and expires in about 120 seconds.
              </p>
              <p className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                Tuláy pays USDC to Gaian’s shared Stellar deposit address,
                verifies the memo, and Gaian settles PHP to the QR.
              </p>
              <p className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
                A simulated result is marked “Simulated” and never presented as
                a live payout.
              </p>
            </div>
          </div>

          <Divider />

          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-success" />
              QR parsed
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-success" />
              Quote locked
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-success" />
              Order placed
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
