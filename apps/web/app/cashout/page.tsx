import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CashoutConsole } from "@/components/cashout-console";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Multi-corridor QR cash-out",
  description:
    "Scan a national QR payload — QR Ph, VietQR, PromptPay or Pix — lock a local quote, and follow the on-chain Stellar settlement timeline.",
};

export const dynamic = "force-dynamic";

function buildNextPath(
  params: Record<string, string | string[] | undefined>,
): string {
  const search = new URLSearchParams();
  for (const key of ["escrowId", "milestone", "country"]) {
    const value = params[key];
    if (typeof value === "string" && value) search.set(key, value);
  }
  const query = search.toString();
  return query ? `/cashout?${query}` : "/cashout";
}

export default async function CashoutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/sign-in?next=${encodeURIComponent(buildNextPath(params))}`);
  }

  return <CashoutConsole />;
}
