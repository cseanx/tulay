import type { Metadata } from "next";

import { CashoutConsole } from "@/components/cashout-console";

export const metadata: Metadata = {
  title: "QR Ph cash-out",
  description:
    "Scan a Philippine QR payload, lock a Gaian PHP quote, and follow the on-chain Stellar settlement timeline.",
};

export default function CashoutPage() {
  return <CashoutConsole />;
}
