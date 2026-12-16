"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, FlaskConical } from "lucide-react";

import { Badge, Button, Card, Divider, Spinner, Stat } from "@/components/ui";

type ProbeAsset = {
  symbol: string;
  name: string;
  network: string;
  chainId: number | null;
  isEvm: boolean;
  addressType: string;
  depositAddress: string;
};

type ProbeResult = {
  supported: boolean;
  simulated: boolean;
  walletId: string;
  assets: ProbeAsset[];
  evidence: string;
  recommendation: string;
};

export function ProbeFystack() {
  const [result, setResult] = useState<ProbeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runProbe() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/remittance/probe-fystack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await response.json()) as Partial<ProbeResult> & {
        ok?: boolean;
        error?: string;
        hint?: string;
      };

      if (!response.ok || !payload.ok) {
        throw new Error(
          [payload.error, payload.hint].filter(Boolean).join(" — ") ||
            "Probe failed.",
        );
      }

      setResult(payload as ProbeResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Probe failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-6 sm:p-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Fystack MPC probe
          </p>
          <h2 className="mt-2 font-serif text-2xl">
            Check the Stellar treasury wallet
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            The sandbox MPC wallet holds Stellar XLM and USDC and received a
            live escrow release. Run the probe to verify the configured wallet
            and its Stellar assets.
          </p>
        </div>
        <Button onClick={runProbe} disabled={loading} variant="secondary">
          {loading ? <Spinner /> : <FlaskConical className="h-4 w-4" />}
          {loading ? "Probing…" : "Run probe"}
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/5 p-3 text-xs leading-5 text-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="mt-5 space-y-4" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={result.supported ? "success" : "warning"}>
              {result.supported ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5" />
              )}
              {result.supported ? "Stellar asset found" : "No Stellar asset found"}
            </Badge>
            {result.simulated ? <Badge tone="warning">Simulated probe</Badge> : null}
            <span className="font-mono text-[10px] text-muted-foreground">
              {result.walletId}
            </span>
          </div>

          <p className="rounded-xl border border-border bg-background/60 p-3 text-xs leading-5 text-muted-foreground">
            {result.evidence}
          </p>
          <p className="rounded-xl border border-warning/20 bg-warning/5 p-3 text-xs leading-5 text-warning">
            {result.recommendation}
          </p>

          {result.assets.length > 0 ? (
            <>
              <Divider />
              <div className="grid gap-3 sm:grid-cols-2">
                {result.assets.map((asset) => (
                  <div
                    key={`${asset.symbol}-${asset.network}`}
                    className="rounded-xl border border-border bg-card p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{asset.symbol}</span>
                      <Badge tone={asset.isEvm ? "neutral" : "info"}>
                        {asset.isEvm ? "EVM" : "Non-EVM"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {asset.network} · {asset.addressType}
                    </p>
                    <p className="mt-2 break-all font-mono text-[10px] text-muted-foreground">
                      {asset.depositAddress}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Stat label="SDK" value="@fystack/sdk 0.2.0" />
          <Stat
            label="Live proof"
            value="Stellar testnet"
            detail="MPC wallet received 9.97 USDC"
          />
          <Stat
            label="Probe"
            value="On demand"
            detail="Uses FYSTACK_WALLET_ID when set"
          />
        </div>
      )}
    </Card>
  );
}
