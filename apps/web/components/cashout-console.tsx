"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  ExternalLink,
  Globe2,
  Layers,
  Link2,
  QrCode,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Smartphone,
} from "lucide-react";

import { Badge, Button, Card, Divider, Field, Input, Spinner, Stat } from "@/components/ui";
import { FlowSteps } from "@/components/flow-steps";
import { QrScanner } from "@/components/qr-scanner";
import {
  CORRIDOR_CODES,
  CORRIDORS,
  DEFAULT_CORRIDOR,
  corridorConfig,
  formatDate,
  formatLocalCurrency,
  formatRate,
  formatUsdc,
  shortAddress,
  statusTone,
  type CorridorCode,
} from "@/lib/format";
import type {
  PayoutView,
  QuoteView,
  ReleasedTranche,
  UnifiedReceipt,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const isDemo = process.env.NEXT_PUBLIC_TULAY_DEMO !== "0";

function apiErrorMessage(
  payload: { error?: string; hint?: string },
  fallback: string,
): string {
  return [payload.error, payload.hint].filter(Boolean).join(" — ") || fallback;
}

export function CashoutConsole() {
  const [corridor, setCorridor] = useState<CorridorCode>(DEFAULT_CORRIDOR);
  const config = corridorConfig(corridor);

  const [qrString, setQrString] = useState(
    () => corridorConfig(DEFAULT_CORRIDOR).demoQr,
  );
  const [amountLocal, setAmountLocal] = useState(
    isDemo
      ? corridorConfig(DEFAULT_CORRIDOR).demoAmount
      : corridorConfig(DEFAULT_CORRIDOR).liveAmount,
  );
  const [showScanner, setShowScanner] = useState(false);
  const [quote, setQuote] = useState<QuoteView | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [payout, setPayout] = useState<PayoutView | null>(null);
  const [receipt, setReceipt] = useState<UnifiedReceipt | null>(null);
  const [receiptWarning, setReceiptWarning] = useState<string | null>(null);
  const [tranche, setTranche] = useState<ReleasedTranche | null>(null);
  const [linkedEscrowId, setLinkedEscrowId] = useState<string | null>(null);
  const [linkedMilestone, setLinkedMilestone] = useState<number | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [payoutLoading, setPayoutLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const quoteExpiresMs = quote ? new Date(quote.expiresAt).getTime() : 0;
  const quoteExpired = Boolean(
    quote && Number.isFinite(quoteExpiresMs) && quoteExpiresMs <= nowMs,
  );
  const quoteSecondsLeft =
    quote && Number.isFinite(quoteExpiresMs)
      ? Math.max(0, Math.ceil((quoteExpiresMs - nowMs) / 1000))
      : 0;

  useEffect(() => {
    if (!quote) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [quote]);

  function clearQuoteDraft() {
    setQuote(null);
    setPayout(null);
    setReceipt(null);
    setReceiptWarning(null);
    setError(null);
  }

  // A release link carries escrowId + milestone into the cash-out console.
  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const escrowId = params.get("escrowId");
    if (!escrowId) return;

    const milestoneParam = params.get("milestone");
    const milestoneIndex =
      milestoneParam !== null ? Number(milestoneParam) : undefined;

    setLinkedEscrowId(escrowId);
    if (milestoneIndex !== undefined && Number.isInteger(milestoneIndex)) {
      setLinkedMilestone(milestoneIndex);
    }

    let cancelled = false;

    (async () => {
      try {
        const response = await fetch(
          `/api/remittance/release?escrowId=${encodeURIComponent(escrowId)}`,
        );
        const payload = (await response.json()) as {
          tranches?: ReleasedTranche[];
        };
        if (cancelled) return;

        if (response.status === 401) {
          setNotice(
            "Unlock the live demo from the header to load this released tranche.",
          );
          return;
        }

        const found =
          milestoneIndex !== undefined
            ? payload.tranches?.find(
                (item) => item.milestoneIndex === milestoneIndex,
              )
            : payload.tranches?.[0];

        if (!found) {
          setNotice("No released tranche was found for this escrow yet.");
          return;
        }

        setTranche(found);
        setNotice(
          `Milestone ${found.milestoneIndex + 1} is unlocked: ${formatUsdc(found.amountUsdc)} USDC.`,
        );
      } catch {
        if (!cancelled) {
          setError("Could not load the released tranche for this escrow.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the pre-filled local amount roughly equal to the unlocked USDC.
  useEffect(() => {
    if (!tranche || tranche.amountUsdc <= 0) return;
    setAmountLocal(
      Math.max(
        1,
        Math.floor(
          tranche.amountUsdc * corridorConfig(corridor).indicativeRate,
        ),
      ),
    );
  }, [corridor, tranche]);

  function selectCorridor(next: CorridorCode) {
    const previousConfig = corridorConfig(corridor);
    const nextConfig = corridorConfig(next);
    setCorridor(next);
    if (!tranche) {
      setAmountLocal(isDemo ? nextConfig.demoAmount : nextConfig.liveAmount);
    }
    setQrString((current) => {
      const isSample =
        !current ||
        current === previousConfig.demoQr ||
        (isDemo && current.startsWith("TULAY-SANDBOX-"));
      if (!isSample) return current;
      if (isDemo) return nextConfig.demoQr;
      return next === "PH" ? nextConfig.demoQr : "";
    });
    setQuote(null);
    setPayout(null);
    setReceipt(null);
    setReceiptWarning(null);
    setError(null);
    setNotice(
      `${nextConfig.flag} ${nextConfig.rail} selected. ${
        nextConfig.status === "LIVE"
          ? "Flagship corridor is live."
          : "Ready corridor — use a real rail payload for a live payout."
      }`,
    );
  }

  async function getQuote() {
    setError(null);
    setNotice(null);
    setQuote(null);
    setPayout(null);
    setReceipt(null);
    setReceiptWarning(null);
    setQuoteLoading(true);

    try {
      const response = await fetch("/api/remittance/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrString, amountLocal, country: corridor }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        quote?: QuoteView;
        error?: string;
        hint?: string;
      };

      if (!response.ok || !payload.quote) {
        throw new Error(apiErrorMessage(payload, "Quote failed."));
      }

      setQuote(payload.quote);
      setNowMs(Date.now());
      setNotice(
        payload.quote.simulated
          ? `SIMULATED SANDBOX ${config.rail} quote. No ${config.currency} or USDC moved.`
          : `${config.rail} quote preview locked by Gaian. Cash out re-quotes and places the order.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Quote failed.");
    } finally {
      setQuoteLoading(false);
    }
  }

  async function cashOut() {
    if (!quote || quoteExpired) {
      setError("Get a fresh quote before cashing out.");
      return;
    }

    setError(null);
    setNotice(null);
    setReceiptWarning(null);
    setPayoutLoading(true);

    try {
      const response = await fetch("/api/remittance/settle-qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          qrString,
          amountLocal,
          country: corridor,
          escrowId: linkedEscrowId ?? undefined,
          milestoneIndex: linkedMilestone ?? undefined,
          waitForCompletion: true,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        payout?: PayoutView;
        receipt?: UnifiedReceipt;
        transactionHash?: string;
        simulated?: boolean;
        fallbackReason?: string;
        receiptWarning?: string;
        error?: string;
        hint?: string;
      };

      if (!response.ok || !payload.payout) {
        throw new Error(apiErrorMessage(payload, "Cash-out failed."));
      }

      setPayout(payload.payout);
      setReceipt(payload.receipt ?? null);
      setReceiptWarning(payload.receiptWarning ?? null);
      setQuote(null);
      setTranche((current) =>
        current
          ? {
              ...current,
              cashoutPending: null,
              cashout: {
                orderId: payload.payout!.orderId,
                txHash: payload.transactionHash ?? null,
                localAmount: payload.payout!.localAmount,
                localCurrency: payload.payout!.localCurrency,
                corridor,
                settledAt: new Date().toISOString(),
                simulated: payload.simulated ?? false,
              },
            }
          : current,
      );
      setNotice(
        payload.fallbackReason ??
          (payload.simulated
            ? `SIMULATED SANDBOX payout. No ${config.currency} moved.`
            : payload.receiptWarning
              ? `${config.currency} settled, but the unified proof needs attention: ${payload.receiptWarning}`
              : `${config.currency} settled to the scanned wallet.`),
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
          <Badge tone="info">
            <Globe2 className="h-3.5 w-3.5" />
            Recipient side · {config.rail}
          </Badge>
          <h1 className="mt-5 max-w-2xl font-serif text-4xl leading-tight tracking-[-0.03em] sm:text-5xl">
            Scan a QR. Settle locally.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
            Paste a national QR payload, lock a {config.currency} quote, and
            watch Gaian settle through on-chain Stellar. QR Ph is live; VietQR,
            PromptPay and Pix are ready corridors.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card/70 p-4 text-xs text-muted-foreground">
          <p className="font-semibold text-foreground">
            {isDemo ? "SIMULATED SANDBOX" : "Live testnet"}
          </p>
          <p className="mt-1">
            {isDemo
              ? "Demo quotes use realistic corridor rates and are always labelled."
              : `Use a real ${config.rail} payload. Live actions spend testnet USDC from the platform treasury and need the stage access code.`}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Payout corridor">
        {CORRIDOR_CODES.map((code) => {
          const item = CORRIDORS[code];
          const active = code === corridor;

          return (
            <button
              key={code}
              type="button"
              aria-pressed={active}
              onClick={() => selectCorridor(code)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted/50",
              )}
            >
              <span aria-hidden="true">{item.flag}</span>
              {item.rail}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em]",
                  active
                    ? "bg-white/15 text-primary-foreground"
                    : item.status === "LIVE"
                      ? "bg-success/10 text-success"
                      : "bg-info/10 text-info",
                )}
              >
                {item.status === "LIVE" ? "Live" : "Ready"}
              </span>
            </button>
          );
        })}
      </div>

      <FlowSteps
        className="mt-9"
        steps={[
          {
            label: "QR",
            detail: `${config.rail} payload`,
            status: qrString.trim().length >= 8 ? "done" : "current",
          },
          {
            label: "Quote",
            detail: `${config.currency} rate and fees`,
            status:
              quote && !quoteExpired
                ? "done"
                : qrString.trim().length >= 8
                  ? "current"
                  : "todo",
          },
          {
            label: "Order",
            detail: "Gaian on-chain",
            status:
              payout
                ? "done"
                : quote && !quoteExpired
                  ? "current"
                  : "todo",
          },
          {
            label: "Settled",
            detail: `${config.currency} to wallet`,
            status: payout?.completed ? "done" : payout ? "current" : "todo",
          },
        ]}
      />

      <div className="mt-9 grid gap-6 lg:grid-cols-[1.03fr_0.97fr]">
        <div className="space-y-6">
          {tranche ? (
            <Card className="border-success/25 bg-success/5 p-6 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="success">Released tranche</Badge>
                <Badge tone={tranche.simulated ? "warning" : "success"}>
                  {tranche.simulated ? "SIMULATED SANDBOX" : "MPC verified"}
                </Badge>
                <Badge tone="info">
                  {corridorConfig(tranche.cashout?.corridor ?? corridor).flag}{" "}
                  {corridorConfig(tranche.cashout?.corridor ?? corridor).rail}
                </Badge>
              </div>
              <h2 className="mt-4 font-serif text-2xl">
                Milestone {tranche.milestoneIndex + 1} ·{" "}
                {formatUsdc(tranche.amountUsdc)} USDC
              </h2>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Escrow {shortAddress(tranche.escrowId, 8)} · custody{" "}
                {tranche.custodyStatus}
                {tranche.treasuryUsdc !== null
                  ? ` · treasury ${formatUsdc(tranche.treasuryUsdc)} USDC`
                  : ""}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5" />
                  Fystack {shortAddress(tranche.fystackSettlementId ?? "—", 8)}
                </span>
                {tranche.explorerUrl ? (
                  <a
                    href={tranche.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
                  >
                    Release tx <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span>Release proof is simulated.</span>
                )}
              </div>
              {tranche.cashout ? (
                <p className="mt-4 rounded-xl border border-warning/20 bg-warning/5 p-3 text-xs leading-5 text-warning">
                  Already cashed out on{" "}
                  {formatDate(tranche.cashout.settledAt, config.timeZone)}.
                  Release another milestone to cash out again.
                </p>
              ) : tranche.cashoutPending ? (
                <p className="mt-4 rounded-xl border border-warning/20 bg-warning/5 p-3 text-xs leading-5 text-warning">
                  A cash-out for this tranche is already in progress or was
                  interrupted. Wait for it to finish before retrying; the route
                  will reject a second concurrent settlement.
                </p>
              ) : (
                <p className="mt-4 rounded-xl border border-success/20 bg-success/5 p-3 text-xs leading-5 text-success">
                  The amount below is pre-filled from this tranche. The route
                  rejects any settlement above the unlocked USDC.
                </p>
              )}
            </Card>
          ) : null}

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
              {isDemo || corridor === "PH" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setQrString(config.demoQr);
                    clearQuoteDraft();
                    setNotice(
                      isDemo
                        ? `Demo payload loaded for the ${config.rail} sandbox quote.`
                        : "Loaded the sample QR Ph payload.",
                    );
                  }}
                >
                  {isDemo ? "Use demo payload" : "Use sample QR Ph payload"}
                </Button>
              ) : (
                <span className="inline-flex items-center rounded-full border border-border bg-background/60 px-3 py-1.5 text-[11px] text-muted-foreground">
                  Paste a real {config.rail} payload from the Gaian tenant.
                </span>
              )}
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
                  railLabel={config.rail}
                  onScan={(value) => {
                    setQrString(value);
                    clearQuoteDraft();
                    setShowScanner(false);
                    setNotice("QR captured from the camera.");
                  }}
                  onClose={() => setShowScanner(false)}
                />
              </div>
            ) : null}

            <Field label="QR payload" hint={config.qrHint} className="mt-5">
              <textarea
                value={qrString}
                onChange={(event) => {
                  setQrString(event.target.value);
                  clearQuoteDraft();
                }}
                rows={4}
                spellCheck={false}
                className="w-full rounded-xl border border-border bg-white/70 px-3 py-3 font-mono text-[11px] leading-5 text-foreground outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10"
              />
            </Field>

            <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <Field
                label="Amount to receive"
                hint={`${config.currency} · ${config.rail}`}
              >
                <div className="relative">
                  <Input
                    type="number"
                    min={1}
                    step="0.01"
                    value={amountLocal}
                    onChange={(event) => {
                      setAmountLocal(Number(event.target.value));
                      clearQuoteDraft();
                    }}
                    className="pr-14 font-mono"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase text-muted-foreground">
                    {config.currency}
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
              disabled={
                payoutLoading ||
                quoteLoading ||
                !quote ||
                quoteExpired ||
                amountLocal <= 0 ||
                Boolean(tranche?.cashout) ||
                Boolean(tranche?.cashoutPending) ||
                Boolean(payout?.completed)
              }
            >
              {payoutLoading ? <Spinner /> : <Banknote className="h-4 w-4" />}
              {payoutLoading
                ? `Settling ${config.currency}…`
                : payout?.completed
                  ? "Settled"
                  : !quote
                    ? "Get a quote first"
                    : quoteExpired
                      ? "Refresh the quote"
                      : `Cash out to ${config.rail}`}
              {!payoutLoading && !payout?.completed ? (
                <ArrowRight className="h-4 w-4" />
              ) : null}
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
                    {formatLocalCurrency(
                      quote.fiatAmount,
                      quote.fiatCurrency,
                    )}
                  </h2>
                </div>
                {quoteExpired ? (
                  <Badge tone="warning">Expired</Badge>
                ) : (
                  <Badge tone="info">
                    <Clock className="h-3.5 w-3.5" />
                    {quoteSecondsLeft}s
                  </Badge>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 rounded-2xl border border-border bg-background/60 p-4 sm:grid-cols-3">
                <Stat
                  label="FX rate"
                  value={`${formatRate(quote.exchangeRate)} ${quote.fiatCurrency}`}
                />
                <Stat
                  label="Settlement"
                  value={`${formatUsdc(Number(quote.settlementAmount))} USDC`}
                  detail={`Fee $${quote.protocolFeeUsd}`}
                />
                <Stat
                  label="Route"
                  value={quote.qrInfo.qrProvider}
                  detail={quote.qrInfo.accountNumber}
                />
              </div>

              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                Beneficiary: {quote.qrInfo.beneficiaryName}. Expires{" "}
                {formatDate(quote.expiresAt, corridorConfig(quote.corridor).timeZone)}.
                {quoteExpired
                  ? " This preview has expired; request a fresh quote before cashing out."
                  : " Cash-out re-quotes with Gaian and places the on-chain order; the quote is single-use."}
              </p>
              <Badge
                tone={quote.simulated ? "warning" : "success"}
                className="mt-4"
              >
                {quote.simulated
                  ? "SIMULATED SANDBOX"
                  : "Gaian sandbox quote"}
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
                  {payout
                    ? formatLocalCurrency(
                        Number(payout.localAmount),
                        payout.localCurrency,
                      )
                    : "Waiting for a QR"}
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
                    {payout.simulated ? "SIMULATED SANDBOX" : "Live testnet settlement"}
                  </Badge>
                  <Badge tone="info">
                    {corridorConfig(payout.corridor).flag}{" "}
                    {corridorConfig(payout.corridor).rail}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 rounded-2xl border border-border bg-background/60 p-4">
                  <Stat
                    label="Received"
                    value={formatLocalCurrency(
                      Number(payout.localAmount),
                      payout.localCurrency,
                    )}
                  />
                  <Stat
                    label="FX"
                    value={`${formatRate(payout.fxRate)} ${payout.localCurrency}`}
                  />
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
                  A {config.currency} amount, the FX rate, the {config.rail}{" "}
                  provider, and a settlement timeline. No seed phrase, no
                  exchange account.
                </p>
              </div>
            )}
          </Card>

          {receipt ? (
            <Card className="p-6 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Unified proof
                  </p>
                  <h2 className="mt-2 font-serif text-2xl">
                    {receipt.escrowId
                      ? `Escrow ${shortAddress(receipt.escrowId, 8)}`
                      : "Cash-out proof"}
                  </h2>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Layers className="h-5 w-5" />
                </span>
              </div>

              <div className="mt-4 space-y-2">
                <ReceiptRow
                  label="Corridor"
                  value={`${config.flag} ${config.rail} · ${config.currency}`}
                />
                <ReceiptRow
                  label="Milestone"
                  value={
                    receipt.milestoneIndex !== null
                      ? `Tranche ${receipt.milestoneIndex + 1}`
                      : "Standalone cash-out"
                  }
                />
                <ReceiptRow
                  label="Gaian order"
                  value={shortAddress(receipt.gaian.orderId, 8)}
                />
                <ReceiptRow
                  label="On-chain receipt"
                  value={
                    receipt.onChain
                      ? shortAddress(receipt.onChain.txHash ?? "recorded", 10)
                      : "Not linked"
                  }
                />
                <ReceiptRow
                  label="Fystack custody"
                  value={
                    receipt.fystackSettlementId
                      ? shortAddress(receipt.fystackSettlementId, 10)
                      : "Not linked"
                  }
                />
                <ReceiptRow label="Custody status" value={receipt.custodyStatus} />
                <ReceiptRow label="Oracle" value={receipt.oracleSource} />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px]">
                {receipt.stellarExpertUrl ? (
                  <a
                    href={receipt.stellarExpertUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
                  >
                    Stellar Expert <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="text-muted-foreground">
                    No live explorer link in sandbox mode.
                  </span>
                )}
                {receipt.gaian.txHash ? (
                  <span className="font-mono text-[10px] text-muted-foreground">
                    Gaian tx {shortAddress(receipt.gaian.txHash, 8)}
                  </span>
                ) : null}
              </div>

              {receiptWarning ? (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-warning/20 bg-warning/5 p-3 text-xs leading-5 text-warning"
                >
                  {receiptWarning}
                </p>
              ) : null}

              <Badge
                tone={receipt.simulated ? "warning" : "success"}
                className="mt-4"
              >
                {receipt.simulated ? "SIMULATED SANDBOX" : "Live proof"}
              </Badge>
            </Card>
          ) : null}

          <div className="rounded-2xl border border-border bg-card/50 p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              How the money moves
            </p>
            <div className="mt-3 space-y-3 text-xs leading-5 text-muted-foreground">
              <p className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                Gaian quotes {config.currency} for the {config.rail} payload,
                then places an on-chain Stellar order. The quote is single-use
                and expires in about 120 seconds.
              </p>
              <p className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                Tuláy pays USDC to Gaian’s shared Stellar deposit address,
                verifies the memo, and Gaian settles {config.currency} to the
                QR.
              </p>
              <p className="flex gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
                A simulated result is marked “SIMULATED SANDBOX” and never
                presented as a live payout.
              </p>
            </div>
          </div>

          <Divider />

          <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted-foreground">
            {[
              {
                label: "QR payload ready",
                done: qrString.trim().length >= 8,
              },
              {
                label: "Quote preview locked",
                done: Boolean(quote) && !quoteExpired,
              },
              { label: "Order placed", done: Boolean(payout) },
              ...(linkedEscrowId
                ? [{ label: "Tranche linked", done: Boolean(tranche) }]
                : []),
            ].map((item) => (
              <span
                key={item.label}
                className={cn(
                  "inline-flex items-center gap-2",
                  !item.done && "text-muted-foreground/60",
                )}
              >
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 text-success" />
                ) : (
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 rounded-full border border-border"
                  />
                )}
                {item.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReceiptRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background/50 px-3 py-2 text-[11px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[60%] break-words text-right font-mono text-[10px] text-foreground">
        {value}
      </span>
    </div>
  );
}
