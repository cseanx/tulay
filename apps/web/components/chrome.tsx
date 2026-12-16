import Link from "next/link";

import { Wordmark } from "@/components/brand";
import { MobileNav } from "@/components/mobile-nav";
import { StageAccessGate } from "@/components/stage-access-gate";
import { Badge } from "@/components/ui";

const NAV_LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/#architecture", label: "Architecture" },
  { href: "/status", label: "Status" },
];

export function LiveBadge() {
  return (
    <Badge tone="success">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      Live testnet
    </Badge>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
        <Wordmark />

        <nav aria-label="Primary" className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md py-2 transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden lg:inline-flex">
            <LiveBadge />
          </span>
          <StageAccessGate />
          <Link
            href="/send"
            className="hidden h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:inline-flex"
          >
            Open app
          </Link>
          <MobileNav badge={<LiveBadge />} />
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
          <p className="max-w-sm text-xs leading-5 text-muted-foreground">
            Runs on Stellar testnet with testnet USDC. No real funds move;
            failed actions return errors, never placeholder payouts.
          </p>
        </div>

        <div className="space-y-1.5 text-sm">
          <p className="pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Product
          </p>
          <Link href="/send" className="flex min-h-10 items-center hover:text-foreground">
            Send a remittance
          </Link>
          <Link href="/cashout" className="flex min-h-10 items-center hover:text-foreground">
            Cash out a QR
          </Link>
          <Link href="/status" className="flex min-h-10 items-center hover:text-foreground">
            Integration status
          </Link>
        </div>

        <div className="space-y-3 text-sm">
          <p className="pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            The build
          </p>
          <p className="text-muted-foreground">
            Stellar Build Your Bridge 2026
            <br />
            Payments &amp; Remittances
          </p>
          <p className="text-muted-foreground">RA!N SYSTEMS</p>
        </div>
      </div>
    </footer>
  );
}
