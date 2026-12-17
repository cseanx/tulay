import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SenderConsole } from "@/components/sender-console";
import { getCurrentUser } from "@/lib/auth/session";
import { listOwnedEscrows, toEscrowView } from "@/lib/escrow-store";
import { loadReceiptForEscrow } from "@/lib/receipts";
import { listReleasedTranches } from "@/lib/settlement-store";
import type { ReceiptView, SavedEscrow } from "@/lib/types";

export const metadata: Metadata = {
  title: "Sender",
  description:
    "Sign in with your passkey, lock USDC in a Trustless Work milestone escrow, and release a tranche.",
};

export const dynamic = "force-dynamic";

export default async function SendPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/send");

  const stored = await listOwnedEscrows(user.id, 10);
  const savedEscrows: SavedEscrow[] = [];
  for (const item of stored) {
    const tranches = await listReleasedTranches(item.engagementId);
    savedEscrows.push({
      escrow: toEscrowView(item),
      released: tranches.map((tranche) => tranche.milestoneIndex),
    });
  }

  const latest = savedEscrows[0] ?? null;
  let initialReceipt: ReceiptView | null = null;
  if (latest) {
    initialReceipt = await loadReceiptForEscrow({
      escrowId: latest.escrow.engagementId,
      corridor: latest.escrow.corridor,
    }).catch(() => null);
  }

  return (
    <SenderConsole
      user={{
        displayName: user.displayName,
        smartAccountId: user.smartAccountId,
      }}
      initialEscrows={savedEscrows}
      initialReceipt={initialReceipt}
    />
  );
}
