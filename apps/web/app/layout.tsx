import type { Metadata } from "next";

import "./globals.css";
import { SiteFooter, SiteHeader } from "@/components/chrome";

export const metadata: Metadata = {
  title: {
    default: "Tuláy — borderless QR settlement on Stellar",
    template: "%s · Tuláy",
  },
  description:
    "A borderless programmable cross-border QR settlement protocol on Stellar & Soroban: OpenZeppelin smart accounts, Trustless Work milestone escrow, Reflector SEP-40 receipts, Fystack MPC custody, and Gaian multi-corridor payouts. QR Ph live; VietQR, PromptPay and Pix ready.",
  applicationName: "Tuláy",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className="min-h-screen antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-primary focus:px-5 focus:text-sm focus:font-semibold focus:text-primary-foreground"
        >
          Skip to main content
        </a>
        <SiteHeader />
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
