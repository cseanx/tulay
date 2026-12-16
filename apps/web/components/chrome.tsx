import Link from "next/link";

import { Wordmark } from "@/components/brand";
import { StageAccessGate } from "@/components/stage-access-gate";
import { Badge } from "@/components/ui";

export function DemoBadge() {
  const isDemo = process.env.NEXT_PUBLIC_TULAY_DEMO !== "0";

  return (
    <Badge tone={isDemo ? "warning" : "success"}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {isDemo ? "Demo mode" : "Live mode"}
    </Badge>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <Wordmark />

        <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
          <Link href="/#how" className="transition-colors hover:text-foreground">
            How it works
          </Link>
          <Link
            href="/#architecture"
            className="transition-colors hover:text-foreground"
          >
            Architecture
          </Link>
          <Link
            href="/status"
            className="transition-colors hover:text-foreground"
          >
            Status
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex">
            <DemoBadge />
          </span>
          <StageAccessGate />
          <Link
            href="/send"
            className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Open demo
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border/70">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Wordmark />
          <p className="max-w-sm text-sm leading-6 text-muted-foreground">
            Borderless USDC settlement on Stellar: milestone escrow, Fystack MPC
            custody, and multi-corridor QR cash-out. QR&nbsp;Ph is live;
            VietQR, PromptPay and Pix are ready.
          </p>
          <p className="text-xs text-muted-foreground">
            Any simulated result is labeled. Demo Day never presents a
            simulation as a real payout.
          </p>
        </div>

        <div className="space-y-3 text-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Product
          </p>
          <Link href="/send" className="block hover:text-foreground">
            Send a remittance
          </Link>
          <Link href="/cashout" className="block hover:text-foreground">
            Cash out a QR
          </Link>
          <Link href="/status" className="block hover:text-foreground">
            Integration status
          </Link>
        </div>

        <div className="space-y-3 text-sm">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            The build
          </p>
          <p className="text-muted-foreground">
            Stellar Build Your Bridge 2026
            <br />
            Payments &amp; Remittances
          </p>
          <p className="text-muted-foreground">
            RA!N Studio / Systems
            <br />
            Angelo Rain Regencia &amp; Armie
          </p>
        </div>
      </div>
    </footer>
  );
}
