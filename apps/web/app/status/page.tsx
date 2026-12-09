import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarClock, ShieldCheck } from "lucide-react";

import { ProbeFystack } from "@/components/probe-fystack";
import { Badge, Card, Stat, StatusDot } from "@/components/ui";
import { env, integrationState } from "@/lib/env";

export const metadata: Metadata = {
  title: "Integration status",
  description:
    "Which Tuláy integrations are live, which are simulated, and the Day 1 gates that must be confirmed before Demo Day.",
};

const stateTone = {
  live: "success",
  demo: "warning",
  unconfigured: "danger",
} as const;

const INTEGRATIONS = [
  {
    key: "trustlessWork",
    name: "Trustless Work",
    state: integrationState.trustlessWork,
    detail: "V2 beta escrow · beta.api.trustlesswork.com",
    note: "V2 key validated. Live escrow funded, milestone 1 released, recipient paid 9.97 USDC; 5 USDC remains. V2 only accepts G... roles, so the platform G... signs and the passkey gates the action.",
  },
  {
    key: "gaian",
    name: "Gaian",
    state: integrationState.gaian,
    detail: "Multi-corridor QR · sandbox.gaian.network",
    note: "QR Ph is live on the standard on-chain Stellar flow: ₱1,000 → 15.963 USDC, payment verified, order completed. VietQR, PromptPay and Pix are wired as ready corridors. Prefund is not required.",
  },
  {
    key: "fystack",
    name: "Fystack",
    state: integrationState.fystack,
    detail: "MPC custody · @fystack/sdk 0.2.0",
    note: "Sandbox probe passed: a Stellar Testnet MPC wallet has XLM + USDC and received 9.97 USDC from a live escrow release.",
  },
  {
    key: "smartAccount",
    name: "OpenZeppelin Smart Account Kit",
    state: integrationState.smartAccount,
    detail: "C... smart account · relayer proxy",
    note: "The public relayer proxy sponsors fees; the browser runs the WebAuthn ceremony. No relayer secret is exposed.",
  },
  {
    key: "reflector",
    name: "Reflector",
    state: integrationState.reflector,
    detail: "SEP-40 tick + TulayBridge receipt",
    note: "The testnet contract and oracle are configured. In demo mode the receipt route still returns a fixture; set TULAY_DEMO=0 to read the live receipt.",
  },
] as const;

const GATES = [
  {
    title: "Stellar Passport profiles",
    detail:
      "Both Angelo and Armie need a builder profile with GitHub connected, and the public repo linked. Missing profile = automatic disqualification.",
    tone: "danger" as const,
    label: "Critical",
  },
  {
    title: "Live escrow flow",
    detail:
      "V2 key validated. 15 USDC funded, milestone 1 approved and released, recipient paid 9.97 USDC after the 0.3% fee; 5 USDC remains. V2 rejects C... roles, so the platform G... signs and the passkey gates the action.",
    tone: "success" as const,
    label: "Done",
  },
  {
    title: "Gaian multi-corridor settlement",
    detail:
      "PH KYC is APPROVED. QR Ph is live on the standard Stellar flow; VietQR, PromptPay and Pix share the same quote → order → settle path. Prefund is not needed.",
    tone: "success" as const,
    label: "Done",
  },
  {
    title: "Fystack Stellar settlement",
    detail:
      "Sandbox probe passed: the MPC wallet has a Stellar Testnet address, a USDC trustline, and 9.97 USDC received from a live escrow release.",
    tone: "success" as const,
    label: "Done",
  },
  {
    title: "3-tool ecosystem bonus",
    detail:
      "We chose OpenZeppelin Smart Account Kit. The PDF’s bonus names Passkey Kit, so confirm with the organizers that Smart Account Kit counts before claiming the bonus.",
    tone: "warning" as const,
    label: "Confirm",
  },
  {
    title: "FX reference",
    detail:
      "Reflector supplies the SEP-40 USD tick; Gaian supplies the corridor FX quote (PHP, VND, THB, BRL). Do not call XLM/USD a local fiat rate.",
    tone: "info" as const,
    label: "Decide",
  },
];

export default function StatusPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <Badge tone="info">Build status</Badge>
          <h1 className="mt-5 max-w-2xl font-serif text-4xl leading-tight tracking-[-0.03em] sm:text-5xl">
            What is live, what is simulated.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
            The contract is real and tested. The external rails are wired behind
            server-only adapters and deterministic fallbacks. This page is the
            honest map for Day 1 and Demo Day.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card/70 p-4 text-xs text-muted-foreground">
          <p className="inline-flex items-center gap-2 font-semibold text-foreground">
            <StatusDot tone={env.demoMode ? "warning" : "success"} pulse />
            {env.demoMode ? "Demo mode" : "Live mode"}
          </p>
          <p className="mt-2">
            Stellar {env.stellar.network} ·{" "}
            {env.stellar.bridgeContractId ? "bridge configured" : "bridge ID pending"}
          </p>
        </div>
      </div>

      <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <Stat label="Network" value={`Stellar ${env.stellar.network}`} detail={env.stellar.rpcUrl} />
        </Card>
        <Card className="p-5">
          <Stat
            label="TulayBridge"
            value={env.stellar.bridgeContractId ? "Configured" : "Pending deploy"}
            detail={env.stellar.bridgeContractId || "Run stellar contract deploy"}
          />
        </Card>
        <Card className="p-5">
          <Stat
            label="Platform signer"
            value={env.stellar.platformAddress ? "Configured" : "Missing"}
            detail="Pays fees and submits Trustless Work XDR"
          />
        </Card>
        <Card className="p-5">
          <Stat
            label="Receipt reader"
            value={integrationState.reflector === "live" ? "Ready" : "Demo"}
            detail="TulayBridge.get_receipt via RPC simulation"
          />
        </Card>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {INTEGRATIONS.map((integration) => (
          <Card key={integration.key} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {integration.name}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {integration.detail}
                </p>
              </div>
              <Badge tone={stateTone[integration.state]}>
                {integration.state}
              </Badge>
            </div>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              {integration.note}
            </p>
          </Card>
        ))}
      </div>

      <div className="mt-6">
        <ProbeFystack />
      </div>

      <section className="mt-12">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <Badge tone="warning">Day 1 gates</Badge>
            <h2 className="mt-4 font-serif text-3xl tracking-[-0.02em]">
              Before the demo is real.
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-5 text-muted-foreground">
            These are the checks that turn the PDF architecture into a working
            submission. Confirm them with the organizers and partners, not by
            assumption.
          </p>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {GATES.map((gate) => (
            <div
              key={gate.title}
              className="rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-foreground">
                  {gate.title}
                </p>
                <Badge tone={gate.tone}>{gate.label}</Badge>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {gate.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-danger/20 bg-danger/5 p-6">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-danger">
            <CalendarClock className="h-4 w-4" />
            Deadline check
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The Rise In page says submissions close{" "}
            <strong className="text-foreground">December 20</strong>. The
            rebuilt PDF says “Dec 21, 10:59 AM PHT”. Treat December 20 as the
            hard deadline and submit a day early; the PDF buffer is not worth
            the risk.
          </p>
        </div>
        <div className="rounded-2xl border border-success/20 bg-success/5 p-6">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-success">
            <ShieldCheck className="h-4 w-4" />
            Safety rule
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            If a live rail is unavailable, the app returns a deterministic
            fixture tagged{" "}
            <span className="font-mono text-xs">SIMULATED SANDBOX</span> and
            shows it in the UI. Demo Day never presents a simulation as a real
            payout.
          </p>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground">
        <span>
          Built for Stellar Build Your Bridge 2026 · Payments &amp; Remittances
        </span>
        <Link href="/send" className="inline-flex items-center gap-1 font-medium text-foreground hover:underline">
          Open the sender demo <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
