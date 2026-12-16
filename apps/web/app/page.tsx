import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CircleDollarSign,
  Fingerprint,
  Landmark,
  LockKeyhole,
  QrCode,
  ScanLine,
  ShieldCheck,
  Sparkles,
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
    tag: "Family",
  },
  {
    title: "Borderless Remote Work & Micro-Grants",
    body: "A client in Singapore pays a designer in Cebu against two deliverables. Grants release against verified milestones. No platform custody, no 5–8% wire fee.",
    tag: "Work",
  },
  {
    title: "Global QR Merchant Pay",
    body: "Inventory, logistics and supplier payments settle to a merchant’s national QR rail — QR Ph, VietQR, PromptPay or Pix — one tranche at a time.",
    tag: "Merchant",
  },
];

const ARCHITECTURE = [
  {
    step: "01",
    title: "Smart account",
    detail: "The sender connects an OpenZeppelin C... smart account with Face ID / Touch ID. No seed phrase to phish.",
    icon: Fingerprint,
  },
  {
    step: "02",
    title: "Oracle-attested receipt",
    detail: "TulayBridge checks Reflector’s SEP-40 tick is fresh, then writes an immutable FX receipt.",
    icon: BadgeCheck,
  },
  {
    step: "03",
    title: "Milestone escrow",
    detail: "Trustless Work holds USDC on-chain. Each tranche releases only when the sender approves it.",
    icon: LockKeyhole,
  },
  {
    step: "04",
    title: "Multi-corridor cash-out",
    detail: "The recipient scans a national QR. Gaian receives USDC on Stellar and settles local currency: QR Ph is live, with VietQR, PromptPay and Pix ready.",
    icon: QrCode,
  },
];

export default function Home() {
  return (
    <div className="overflow-hidden">
      <section className="relative mx-auto max-w-6xl px-5 pt-14 pb-20 sm:px-8 sm:pt-20 lg:pt-24">
        <div className="grid items-center gap-16 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="relative z-10">
            <Badge tone="info" className="mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              Stellar Build Your Bridge 2026
            </Badge>

            <h1 className="max-w-2xl font-serif text-5xl leading-[0.98] tracking-[-0.03em] text-foreground sm:text-6xl lg:text-7xl">
              Send USDC{" "}
              <span className="text-muted-foreground">borderless.</span>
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
                Start the sender demo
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
                <Fingerprint className="h-4 w-4 text-primary" />
                Face ID, not seed phrases
              </span>
              <span className="inline-flex items-center gap-2">
                <Landmark className="h-4 w-4 text-accent" />
                QR Ph live · VietQR · PromptPay · Pix
              </span>
            </div>
          </div>

          <HeroVisual />
        </div>

        <div className="mt-20 flex flex-wrap items-center gap-x-8 gap-y-4 border-y border-border/70 py-6">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Built with
          </span>
          {STACK.map((item) => (
            <span
              key={item}
              className="text-sm font-medium text-muted-foreground/90"
            >
              {item}
            </span>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-6 sm:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <Badge tone="neutral">Corridors</Badge>
            <h2 className="mt-4 max-w-xl font-serif text-3xl leading-tight tracking-[-0.02em] sm:text-4xl">
              One protocol. Four national rails.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-muted-foreground">
            QR Ph is the live flagship. VietQR, PromptPay and Pix run through
            the same quote → order → on-chain settle path, ready for a real
            rail payload.
          </p>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CORRIDOR_CODES.map((code) => {
            const corridor = CORRIDORS[code];
            return (
              <div
                key={code}
                className="rounded-2xl border border-border bg-card p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl" aria-hidden="true">
                    {corridor.flag}
                  </span>
                  <Badge tone={corridorStatusTone(corridor.status)}>
                    {corridor.status === "LIVE" ? "Live" : "Ready"}
                  </Badge>
                </div>
                <h3 className="mt-4 font-serif text-xl">{corridor.rail}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {corridor.currency} · {corridor.provider}
                </p>
                <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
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
          <div>
            <Badge tone="neutral">The last mile</Badge>
            <h2 className="mt-5 max-w-2xl font-serif text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">
              Most remittance demos stop at the send.
              <span className="text-muted-foreground">
                {" "}
                Tuláy finishes the journey.
              </span>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted-foreground">
            One protocol, many national rails. The recipient does not need a
            seed phrase, a crypto exchange, or a bank branch — just the QR code
            already in their wallet.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            {
              number: "01",
              title: "Connect with a passkey",
              body: "The sender connects a C... smart account with Face ID or Touch ID. In this testnet build the platform G... relayer submits the release and signs the TulayBridge receipt; V2 does not accept a C... approver. Live actions need the stage access code.",
              icon: Fingerprint,
              tone: "text-primary",
            },
            {
              number: "02",
              title: "Release by milestone",
              body: "Trustless Work keeps each tranche separate. Tuition, groceries and utilities are not one blind lump sum; the sender approves what is real.",
              icon: LockKeyhole,
              tone: "text-accent",
            },
            {
              number: "03",
              title: "Cash out to a local QR",
              body: "Released USDC moves to the settlement treasury. Gaian quotes the local rate, receives the on-chain Stellar payment, and settles to the scanned national QR.",
              icon: QrCode,
              tone: "text-info",
            },
          ].map((item) => (
            <Card key={item.number} className="p-7">
              <div className="flex items-start justify-between">
                <span className="font-mono text-xs text-muted-foreground">
                  {item.number}
                </span>
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-muted/60 ${item.tone}`}
                >
                  <item.icon className="h-5 w-5" />
                </span>
              </div>
              <h3 className="mt-8 font-serif text-2xl tracking-tight">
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
            <Badge tone="warning">Built for real moments</Badge>
            <h2 className="mt-5 font-serif text-4xl leading-tight tracking-[-0.02em]">
              A remittance is not always one payment.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">
              It is tuition on Monday, groceries on Friday, and an emergency
              buffer that should not be released yet. Milestones make that
              rhythm legible on-chain.
            </p>
            <div className="mt-7 inline-flex items-center gap-3 rounded-2xl border border-border bg-background/60 px-4 py-3">
              <CircleDollarSign className="h-5 w-5 text-accent" />
              <div>
                <p className="text-xs font-semibold text-foreground">
                  300 USDC locked · 3 tranches
                </p>
                <p className="text-[11px] text-muted-foreground">
                  One escrow, released one milestone at a time
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {USE_CASES.map((useCase) => (
              <div
                key={useCase.title}
                className="rounded-2xl border border-border bg-background/70 p-5"
              >
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  {useCase.tag}
                </span>
                <h3 className="mt-3 font-serif text-xl leading-tight">
                  {useCase.title}
                </h3>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {useCase.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="architecture" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <Badge tone="neutral">Under the hood</Badge>
            <h2 className="mt-5 max-w-2xl font-serif text-4xl leading-tight tracking-[-0.02em] sm:text-5xl">
              Four layers. One honest bridge.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted-foreground">
            Secrets live on the server. The browser only touches the passkey and
            the camera. Simulated outputs are always labeled.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {ARCHITECTURE.map((item) => (
            <div
              key={item.step}
              className="relative rounded-2xl border border-border bg-card p-6"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-muted-foreground">
                  {item.step}
                </span>
                <item.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="mt-7 font-serif text-xl">{item.title}</h3>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {item.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-2xl border border-border bg-card/70 p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              The flow
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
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
                    <ArrowRight className="h-3.5 w-3.5 text-border" />
                  ) : null}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-success/25 bg-success/5 p-6">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-success">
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
              <Badge tone="success">Try the two-sided demo</Badge>
              <h2 className="mt-5 max-w-xl font-serif text-4xl leading-tight tracking-[-0.02em]">
                Send from anywhere. Cash out where it matters.
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-6 text-muted-foreground">
                The sender demo creates a milestone escrow and releases a
                tranche. The recipient demo scans a national QR, locks a local
                quote, and shows the settlement. Every simulated result is
                marked.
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
            <span>RA!N Studio / Systems</span>
          </div>
        </Card>
      </section>
    </div>
  );
}

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="absolute -left-6 top-10 hidden w-44 rotate-[-7deg] rounded-2xl border border-border bg-card/90 p-4 shadow-lg backdrop-blur sm:block">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Passkey verified
        </p>
        <p className="mt-2 text-sm font-semibold text-foreground">
          Smart account connected
        </p>
        <p className="mt-1 font-mono text-[10px] text-muted-foreground">
          C...9F2A · auth payload
        </p>
      </div>

      <div className="absolute -right-4 bottom-16 hidden w-48 rotate-[6deg] rounded-2xl border border-border bg-card/90 p-4 shadow-lg backdrop-blur sm:block">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Reflector SEP-40
        </p>
        <p className="mt-2 text-sm font-semibold text-foreground">
          Tick is fresh
        </p>
        <p className="mt-1 font-mono text-[10px] text-muted-foreground">
          1.0000 USD · 14 dec
        </p>
      </div>

      <div className="phone-shadow relative mx-auto w-[19.5rem] rounded-[2.6rem] border border-border bg-[#0e2f2c] p-3">
        <div className="overflow-hidden rounded-[2.1rem] bg-[#fbf7ef]">
          <div className="flex items-center justify-between border-b border-black/5 px-5 py-4">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0e4f48] text-[10px] font-bold text-[#fffdf9]">
                T
              </div>
              <div>
                <p className="text-[10px] font-semibold text-[#102a2a]">
                  Tuláy remittance
                </p>
                <p className="text-[9px] text-[#62736e]">to Maria · Cebu</p>
              </div>
            </div>
            <span className="rounded-full bg-[#2f7d5d]/10 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-[#2f7d5d]">
              Funded
            </span>
          </div>

          <div className="px-5 py-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#62736e]">
              Escrow balance
            </p>
            <div className="mt-2 flex items-end gap-2">
              <p className="font-serif text-5xl tracking-[-0.04em] text-[#102a2a]">
                300
              </p>
              <span className="mb-2 text-xs font-semibold text-[#62736e]">
                USDC
              </span>
            </div>
            <p className="mt-1 text-[10px] text-[#62736e]">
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
                  className="flex items-center justify-between rounded-xl border border-black/5 bg-white/60 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[9px] ${
                        item.done
                          ? "bg-[#2f7d5d] text-white"
                          : "bg-[#e9e1d3] text-[#62736e]"
                      }`}
                    >
                      {item.done ? "✓" : "·"}
                    </span>
                    <span className="text-[10px] font-medium text-[#102a2a]">
                      {item.label}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#102a2a]">
                    {item.amount}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-2xl bg-[#0e4f48] p-4 text-[#fffdf9]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/60">
                    Cash-out
                  </p>
                  <p className="mt-1 text-sm font-semibold">Scan to settle locally</p>
                </div>
                <QrCode className="h-9 w-9 text-[#e4684a]" />
              </div>
              <div className="mt-3 flex items-center justify-between text-[9px] text-white/70">
                <span>Maya · •••• 1234</span>
                <span className="rounded-full bg-white/10 px-2 py-1">
                  On-chain
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="animate-drift absolute -bottom-4 left-1/2 w-[17rem] -translate-x-1/2 rounded-2xl border border-border bg-card p-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-success/10 text-success">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[10px] font-semibold text-foreground">
                PHP 17,250 settled
              </p>
              <p className="text-[9px] text-muted-foreground">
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
