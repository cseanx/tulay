import type { Metadata } from "next";

import { SenderConsole } from "@/components/sender-console";

export const metadata: Metadata = {
  title: "Sender demo",
  description:
    "Create an OpenZeppelin smart account, lock USDC in a Trustless Work milestone escrow, and release a tranche with Face ID.",
};

export default function SendPage() {
  return <SenderConsole />;
}
