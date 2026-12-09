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
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
