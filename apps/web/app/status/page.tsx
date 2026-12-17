import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarClock, ShieldCheck } from "lucide-react";

import { ProbeFystack } from "@/components/probe-fystack";
import { Badge, Card, Stat, StatusDot } from "@/components/ui";
import { env, integrationState } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Integration status",
  description:
    "Live Stellar testnet integration status and readiness notes for Tuláy.",
};

const stateTone = {
  live: "success",
  unconfigured: "danger",
} as const;

const INTEGRATIONS = [
  {
    key: "trustlessWork",
    name: "Trustless Work",
    state: integrationState.trustlessWork,
    detail: "V2 beta escrow · beta.api.trustlesswork.com",
    note: "V2 key validated. Live escrow funded, milestone 1 released, recipient paid 9.97 USDC; 5 USDC remains. V2 only accepts G... roles, so the platform G... relayer submits releases.",
  },
  {
    key: "gaian",
    name: "Gaian",
    state: integrationState.gaian,
    detail: "Multi-corridor QR · sandbox.gaian.network",
    note: "QR Ph is live on the standard on-chain Stellar flow: ₱1,000 → 15.963 USDC, payment verified, order completed. VietQR, PromptPay and Pix share the same route and need a real rail payload for a live payout. Prefund is not required.",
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
    note: "Passkey sign-up registers the WebAuthn credential and verifies the deployed C... smart account on testnet; sign-in verifies a server-issued assertion challenge. The platform G... relayer submits the escrow/release and signs the TulayBridge receipt.",
  },
  {
    key: "reflector",
    name: "Reflector",
    state: integrationState.reflector,
    detail: "SEP-40 tick + TulayBridge receipt",
    note: "The testnet contract and oracle are configured. Receipts are read live from TulayBridge via RPC simulation.",
  },
  {
    key: "database",
    name: "Neon Postgres",
    state: integrationState.database,
    detail: "Durable store · Drizzle ORM + pg",
    note: "Escrow receipts, released tranches, passkey credentials, challenges, sessions and owner-scoped escrows persist through the pooled Neon connection; migrations run on the direct connection. /api/remittance/health pings the database on every request.",
  },
] as const;

const GATES = [
  {
    title: "Live testnet rails",
    detail:
      "The TulayBridge contract, Reflector receipt, Trustless Work V2 escrow, Fystack MPC treasury check and Gaian QR Ph settlement are live-proven on Stellar testnet.",
    tone: "success" as const,
    label: "Done",
  },
  {
    title: "Live stage guardrails",
    detail:
      "Released tranches and escrow receipts persist to Neon Postgres, cash-out reserves the tranche with a conditional UPDATE before any order is placed, and a second settlement of the same tranche is rejected.",
    tone: "success" as const,
    label: "Done",
  },
  {
    title: "Passkey auth + owner scope",
    detail:
      "Sign-up verifies the WebAuthn registration and the smart-account deployment transaction on testnet. Sign-in verifies single-use server challenges. Sessions are HTTP-only; release and cash-out require a fresh step-up passkey assertion bound to the action parameters; escrow, release, cash-out and receipt reads are scoped to the signed-in owner.",
    tone: "success" as const,
    label: "Done",
  },
  {
    title: "Ready corridors",
    detail:
      "VietQR, PromptPay and Pix share the quote → order → settle path. A live payout needs a real rail payload from the Gaian tenant; QR Ph is the live-proven corridor.",
    tone: "info" as const,
    label: "Ready",
  },
  {
    title: "3-tool ecosystem bonus",
    detail:
      "We chose OpenZeppelin Smart Account Kit. The PDF’s bonus names Passkey Kit, so confirm with the organizers that Smart Account Kit counts before claiming the bonus.",
    tone: "warning" as const,
    label: "Confirm",
  },
  {
    title: "Submission deadline",
    detail:
      "Rise In lists December 20; the PDF says Dec 21, 10:59 AM PHT. Submit by December 20 and keep a backup recording.",
    tone: "warning" as const,
    label: "Dec 20",
  },
  {
    title: "FX reference",
    detail:
      "Reflector supplies the SEP-40 USD tick; Gaian supplies the corridor FX quote (PHP, VND, THB, BRL). XLM/USD is not a local fiat rate.",
    tone: "info" as const,
    label: "Decided",
  },
];

export default function StatusPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <h1 className="max-w-2xl font-serif text-3xl leading-tight tracking-[-0.03em] sm:text-4xl lg:text-5xl">
            Live on Stellar testnet.
          </h1>
          <p className="mt-4 max-w-[62ch] text-sm leading-6 text-muted-foreground">
            The contract is real and tested. The external rails are wired behind
            server-only adapters with no demo fallbacks. This page is the honest
            integration map for the live testnet app.
          </p>
        </div>
        <div className="max-w-xs rounded-2xl border border-border bg-card/70 p-4 text-xs leading-5 text-muted-foreground">
          <p className="inline-flex items-center gap-2 font-semibold text-foreground">
            <StatusDot tone="success" pulse />
            Live testnet
          </p>
          <p className="mt-2">
            Stellar {env.stellar.network} ·{" "}
            {env.stellar.bridgeContractId ? "bridge configured" : "bridge ID pending"}
          </p>
        </div>
      </div>

      <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <Stat
            label="Network"
            value={`Stellar ${env.stellar.network}`}
            detail={<span className="break-all">{env.stellar.rpcUrl}</span>}
          />
        </Card>
        <Card className="p-5">
          <Stat
            label="TulayBridge"
            value={env.stellar.bridgeContractId ? "Configured" : "Pending deploy"}
            detail={
              <span className="break-all font-mono">
                {env.stellar.bridgeContractId || "Run stellar contract deploy"}
              </span>
            }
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
            value={integrationState.reflector === "live" ? "Ready" : "Unconfigured"}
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
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {integration.detail}
                </p>
              </div>
              <Badge tone={stateTone[integration.state]}>
                {integration.state}
              </Badge>
            </div>
            <p className="mt-4 max-w-[48ch] text-xs leading-5 text-muted-foreground">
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
            <h2 className="font-serif text-3xl tracking-[-0.02em]">
              What is ready for the live stage.
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-5 text-muted-foreground">
            Current state of the live testnet build and the remaining
            submission notes. Confirm partner and organizer requirements, not
            by assumption.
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
              <p className="mt-2 max-w-[52ch] text-xs leading-5 text-muted-foreground">
                {gate.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-danger/25 bg-danger/5 p-6">
          <h2 className="flex items-center gap-2 font-serif text-xl text-foreground">
            <CalendarClock className="h-4 w-4 text-danger" aria-hidden="true" />
            Deadline check
          </h2>
          <p className="mt-3 max-w-[62ch] text-sm leading-6 text-muted-foreground">
            The Rise In page says submissions close{" "}
            <strong className="text-foreground">December 20</strong>. The
            rebuilt PDF says “Dec 21, 10:59 AM PHT”. Treat December 20 as the
            hard deadline and submit a day early; the PDF buffer is not worth
            the risk.
          </p>
          <p className="mt-2 max-w-[62ch] text-sm leading-6 text-muted-foreground">
            Before Demo Day, confirm both Stellar Passport builder profiles
            with GitHub connected and the public repo linked.
          </p>
        </div>
        <div className="rounded-2xl border border-success/25 bg-success/10 p-6">
          <h2 className="flex items-center gap-2 font-serif text-xl text-foreground">
            <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" />
            Safety rule
          </h2>
          <p className="mt-3 max-w-[62ch] text-sm leading-6 text-muted-foreground">
            If a live rail is unavailable, the app returns an explicit error and
            never presents a placeholder payout. Live testnet mutations only
            spend testnet USDC from the platform treasury.
          </p>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground">
        <span>
          Built for Stellar Build Your Bridge 2026 · Payments &amp; Remittances
        </span>
        <Link href="/send" className="inline-flex min-h-11 items-center gap-1 font-medium text-foreground hover:underline">
          Open the sender flow <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
