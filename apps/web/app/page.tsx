import Link from "next/link";
import {
  ArrowRight,
  CircleDollarSign,
  Fingerprint,
  Landmark,
  QrCode,
  ScanLine,
  ShieldCheck,
  Wallet,
} from "lucide-react";

import { Badge, Card, Divider, StatusDot } from "@/components/ui";
import {
  CORRIDOR_CODES,
  CORRIDORS,
  corridorStatusTone,
} from "@/lib/format";

const STACK = [
  "Soroban",
  "Stellar",
  "OpenZeppelin Smart Accounts",
  "Trustless Work",
  "Reflector",
  "Fystack",
  "Gaian",
];

const USE_CASES = [
  {
    title: "Goal-Protected Family Remittances",
    body: "A parent locks the full school term, then releases tuition only when each enrollment step is confirmed. The student scans the school’s local QR to settle.",
  },
  {
    title: "Borderless Remote Work & Micro-Grants",
    body: "A client in Singapore pays a designer in Cebu against two deliverables. Grants release against verified milestones. No platform custody, no 5–8% wire fee.",
  },
  {
    title: "Global QR Merchant Pay",
    body: "Inventory, logistics and supplier payments settle to a merchant’s national QR rail — QR Ph, VietQR, PromptPay or Pix — one tranche at a time.",
  },
];

const ARCHITECTURE = [
  {
    step: "01",
    title: "Smart account",
    detail: "The sender connects an OpenZeppelin C... smart account with Face ID or Touch ID. No seed phrase to phish.",
  },
  {
    step: "02",
    title: "Oracle-attested receipt",
    detail: "TulayBridge checks Reflector’s SEP-40 tick is fresh, then writes an immutable FX receipt.",
  },
  {
    step: "03",
    title: "Milestone escrow",
    detail: "Trustless Work holds USDC on-chain. Each tranche releases only when the sender approves it.",
  },
  {
    step: "04",
    title: "Multi-corridor cash-out",
    detail: "The recipient scans a national QR. Gaian receives USDC on Stellar and settles local currency: QR Ph is live, with VietQR, PromptPay and Pix ready.",
  },
];

export default function Home() {
  return (
    <div className="overflow-hidden">
      <section className="relative mx-auto max-w-6xl px-5 pt-14 pb-20 sm:px-8 sm:pt-20 lg:pt-24">
        <div className="grid items-center gap-16 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="relative z-10">
            <h1 className="max-w-2xl font-serif text-[2.65rem] leading-[1.03] tracking-[-0.03em] text-foreground sm:text-5xl lg:text-[3.5rem]">
              Send USDC{" "}
              <span className="text-muted-foreground">borderless.</span>{" "}
              <br />
              They settle in{" "}
              <span className="relative inline-block text-accent">
                local currency.
                <svg
                  aria-hidden="true"
                  viewBox="0 0 220 14"
                  className="absolute -bottom-2 left-0 w-full text-accent/35"
                  fill="none"
                >
                  <path
                    d="M3 9.5c38-6 70-6 107-2.5 34 3.2 65 3.4 107-1.5"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="mt-8 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              Tuláy is a borderless programmable cross-border QR settlement
              protocol on Stellar &amp; Soroban. Lock USDC in a milestone escrow
              with a passkey smart account, release it tranche by tranche, and let the recipient
              scan a national QR — starting with the Philippines’ QR Ph.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/send"
                className="inline-flex h-13 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
              >
                Start the sender flow
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/cashout"
                className="inline-flex h-13 items-center justify-center gap-2 rounded-full border border-border bg-card px-7 text-sm font-semibold text-foreground transition-colors hover:bg-muted/70"
              >
                <ScanLine className="h-4 w-4" />
                Cash out a QR
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-success" />
                Non-custodial escrow
              </span>
              <span className="inline-flex items-center gap-2">
                <Fingerprint className="h-4 w-4 text-primary" aria-hidden="true" />
                Passkey, not seed phrases
              </span>
              <span className="inline-flex items-center gap-2">
                <Landmark className="h-4 w-4 text-accent" aria-hidden="true" />
                QR Ph live · VietQR · PromptPay · Pix
              </span>
            </div>
          </div>

          <HeroVisual />
        </div>

        <div className="mt-16 flex flex-wrap items-center gap-x-8 gap-y-3 border-y border-border/70 py-6">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Built with
          </span>
          {STACK.map((item) => (
            <span key={item} className="text-sm font-medium text-muted-foreground">
              {item}
            </span>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-6 sm:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <h2 className="max-w-xl font-serif text-3xl leading-tight tracking-[-0.02em] sm:text-4xl">
            One protocol. Four national rails.
          </h2>
          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            QR Ph is the live flagship. VietQR, PromptPay and Pix run through
            the same quote → order → on-chain settle path, ready for a real
            rail payload.
          </p>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CORRIDOR_CODES.map((code) => {
            const corridor = CORRIDORS[code];
            return (
              <div
                key={code}
                className="rounded-2xl border border-border bg-card p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-2xl" aria-hidden="true">
                    {corridor.flag}
                  </span>
                  <Badge tone={corridorStatusTone(corridor.status)}>
                    {corridor.status === "LIVE" ? "Live" : "Ready"}
                  </Badge>
                </div>
                <h3 className="mt-4 font-serif text-xl">{corridor.rail}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {corridor.currency} · {corridor.provider}
                </p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {corridor.status === "LIVE"
                    ? "Proven on Stellar testnet with a real Gaian order."
                    : "Wired through the same Gaian v2 router; needs a live rail payload."}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h2 className="max-w-2xl font-serif text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">
            Most remittance flows stop at the send.
            <span className="text-muted-foreground">
              {" "}
              Tuláy finishes the journey.
            </span>
          </h2>
          <p className="max-w-sm text-sm leading-6 text-muted-foreground">
            One protocol, many national rails. The recipient does not need a
            seed phrase, a crypto exchange, or a bank branch — just the QR code
            already in their wallet.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            {
              title: "Connect with a passkey",
              body: "The sender connects a C... smart account with Face ID or Touch ID. In this testnet build the platform G... relayer submits the release and signs the TulayBridge receipt; V2 does not accept a C... approver. Live actions need the stage access code.",
            },
            {
              title: "Release by milestone",
              body: "Trustless Work keeps each tranche separate. Tuition, groceries and utilities are not one blind lump sum; the sender approves what is real.",
            },
            {
              title: "Cash out to a local QR",
              body: "Released USDC moves to the settlement treasury. Gaian quotes the local rate, receives the on-chain Stellar payment, and settles to the scanned national QR.",
            },
          ].map((item) => (
            <Card key={item.title} className="p-6 sm:p-7">
              <h3 className="font-serif text-xl tracking-tight sm:text-2xl">
                {item.title}
              </h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {item.body}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="grid gap-10 rounded-[2rem] border border-border bg-card/60 p-7 sm:p-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
          <div>
            <h2 className="font-serif text-3xl leading-tight tracking-[-0.02em] sm:text-4xl">
              A remittance is not always one payment.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">
              It is tuition on Monday, groceries on Friday, and an emergency
              buffer that should not be released yet. Milestones make that
              rhythm legible on-chain.
            </p>
            <div className="mt-7 inline-flex items-center gap-3 rounded-2xl bg-background/70 px-4 py-3">
              <CircleDollarSign className="h-5 w-5 text-accent" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  300 USDC locked · 3 tranches
                </p>
                <p className="text-xs text-muted-foreground">
                  One escrow, released one milestone at a time
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {USE_CASES.map((useCase) => (
              <div
                key={useCase.title}
                className="rounded-2xl bg-background/70 p-5"
              >
                <h3 className="font-serif text-xl leading-tight">
                  {useCase.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {useCase.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="architecture" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <h2 className="max-w-2xl font-serif text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">
            Four layers. One honest bridge.
          </h2>
          <p className="max-w-sm text-sm leading-6 text-muted-foreground">
            Secrets live on the server. The browser only touches the passkey and
            the camera. Every step runs against Stellar testnet.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {ARCHITECTURE.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <h3 className="font-serif text-xl">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {item.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-2xl border border-border bg-card/70 p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              The flow
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
              {[
                "Passkey smart account",
                "TulayBridge receipt",
                "Trustless Work escrow",
                "Fystack treasury",
                "Gaian multi-corridor",
                "Local wallet",
              ].map((item, index, all) => (
                <span key={item} className="inline-flex items-center gap-2">
                  <span className="rounded-full border border-border bg-background px-3 py-1.5 text-foreground">
                    {item}
                  </span>
                  {index < all.length - 1 ? (
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                  ) : null}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-success/25 bg-success/10 p-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-success">
              <StatusDot tone="success" />
              Architecture note
            </p>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Gaian v2 supports Stellar on its standard on-chain flow
              (chainId 148). Tuláy quotes the local rate, pays USDC to Gaian’s
              shared Stellar deposit address, verifies the memo, and Gaian
              settles local currency. QR Ph is live; VietQR, PromptPay and Pix
              are ready. No prefund is required. Fystack’s sandbox also holds
              Stellar USDC in its MPC wallet.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <Card className="overflow-hidden p-0">
          <div className="grid gap-8 p-8 sm:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <h2 className="max-w-xl font-serif text-4xl leading-tight tracking-[-0.02em]">
                Send from anywhere. Cash out where it matters.
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-6 text-muted-foreground">
                The sender flow creates a milestone escrow and releases a
                tranche. The recipient flow scans a national QR, previews a
                local quote, and shows the settlement. Every step is anchored by
                a real testnet receipt.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <Link
                href="/send"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Wallet className="h-4 w-4" />
                Sender flow
              </Link>
              <Link
                href="/cashout"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-background px-6 text-sm font-semibold text-foreground transition-colors hover:bg-muted/70"
              >
                <QrCode className="h-4 w-4" />
                Recipient flow
              </Link>
            </div>
          </div>
          <Divider />
          <div className="flex flex-wrap items-center justify-between gap-4 px-8 py-5 text-xs text-muted-foreground sm:px-10">
            <span className="inline-flex items-center gap-2">
              <StatusDot tone="success" /> Live on Stellar testnet
            </span>
            <span>Built for Stellar Build Your Bridge 2026</span>
            <span>RA!N SYSTEMS</span>
          </div>
        </Card>
      </section>
    </div>
  );
}

function HeroVisual() {
  return (
    <div className="mx-auto w-full max-w-md">
      <div className="phone-shadow relative mx-auto w-full max-w-[19.5rem] rounded-[2.6rem] border border-border bg-[#0e2f2c] p-3">
        <div className="overflow-hidden rounded-[2.1rem] bg-[#fbf7ef]">
          <div className="flex items-center justify-between border-b border-black/5 px-5 py-4">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0e4f48] text-xs font-bold text-[#fffdf9]">
                T
              </div>
              <div>
                <p className="text-xs font-semibold text-[#102a2a]">
                  Tuláy remittance
                </p>
                <p className="text-xs text-[#4d5e59]">to Maria · Cebu</p>
              </div>
            </div>
            <span className="rounded-full bg-[#236b4e]/10 px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.06em] text-[#1f6147]">
              Funded
            </span>
          </div>

          <div className="px-5 py-5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#4d5e59]">
              Escrow balance
            </p>
            <div className="mt-2 flex items-end gap-2">
              <p className="font-serif text-5xl tracking-[-0.04em] text-[#102a2a]">
                300
              </p>
              <span className="mb-2 text-xs font-semibold text-[#4d5e59]">
                USDC
              </span>
            </div>
            <p className="mt-1 text-xs text-[#4d5e59]">
              ≈ PHP 17,250 · QR Ph flagship
            </p>

            <div className="mt-5 space-y-2.5">
              {[
                { label: "Tuition · first tranche", amount: "150", done: true },
                { label: "Groceries + utilities", amount: "100", done: false },
                { label: "Tuition · final tranche", amount: "50", done: false },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-2 rounded-xl border border-black/5 bg-white/60 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ${
                        item.done
                          ? "bg-[#236b4e] text-white"
                          : "bg-[#e9e1d3] text-[#4d5e59]"
                      }`}
                    >
                      {item.done ? "✓" : "·"}
                    </span>
                    <span className="text-xs font-medium text-[#102a2a]">
                      {item.label}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#102a2a]">
                    {item.amount}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-2xl bg-[#0e4f48] p-4 text-[#fffdf9]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-white/85">
                    Cash-out
                  </p>
                  <p className="mt-1 text-sm font-semibold">Scan to settle locally</p>
                </div>
                <QrCode className="h-9 w-9 shrink-0 text-[#f0a18e]" aria-hidden="true" />
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 text-xs text-white/85">
                <span>Maya · •••• 1234</span>
                <span className="rounded-full bg-white/15 px-2 py-1">
                  On-chain
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            Passkey verified
          </p>
          <p className="mt-1.5 text-sm font-semibold leading-5 text-foreground">
            Smart account connected
          </p>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            C...9F2A · WebAuthn
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            Reflector SEP-40
          </p>
          <p className="mt-1.5 text-sm font-semibold leading-5 text-foreground">
            Tick is fresh
          </p>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            1.0000 USD · 14 dec
          </p>
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-success/10 text-success">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-foreground">
                PHP 17,250 settled
              </p>
              <p className="text-xs text-muted-foreground">
                Gaian · QR Ph · on-chain Stellar
              </p>
            </div>
          </div>
          <Badge tone="success">Done</Badge>
        </div>
      </div>
    </div>
  );
}
