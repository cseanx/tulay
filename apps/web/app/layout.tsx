import type { Metadata } from "next";

import "./globals.css";
import { SiteFooter, SiteHeader } from "@/components/chrome";

export const metadata: Metadata = {
  title: {
    default: "Tuláy — USDC remittances, cashed out to QR Ph",
    template: "%s · Tuláy",
  },
  description:
    "A seedless USDC remittance bridge on Stellar: Passkey Kit smart wallets, Trustless Work milestone escrow, Reflector FX, Fystack MPC and Gaian QR Ph cash-out.",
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
