import type { Metadata } from "next";

import { CashoutConsole } from "@/components/cashout-console";

export const metadata: Metadata = {
  title: "Multi-corridor QR cash-out",
  description:
    "Scan a national QR payload — QR Ph, VietQR, PromptPay or Pix — lock a local quote, and follow the on-chain Stellar settlement timeline.",
};

export default function CashoutPage() {
  return <CashoutConsole />;
}
