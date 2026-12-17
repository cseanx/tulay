import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SignUpForm } from "@/components/auth-forms";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Create account",
  description:
    "Create a Tuláy account with a passkey and deploy your Stellar smart account.",
};

export default async function SignUpPage() {
  const user = await getCurrentUser();
  if (user) redirect("/send");

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1fr_0.9fr] lg:items-start">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Passkey-first account
        </p>
        <h1 className="mt-3 max-w-xl font-serif text-3xl leading-tight tracking-[-0.03em] sm:text-4xl lg:text-5xl">
          Create your Tuláy account with a passkey.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
          Your browser creates a passkey and Smart Account Kit deploys a Stellar
          smart account whose primary signer is that passkey. We verify both the
          passkey and the on-chain deployment before opening your session.
        </p>
        <ul className="mt-6 space-y-3 text-sm leading-6 text-muted-foreground">
          <li className="rounded-2xl bg-card/80 p-4">
            <span className="font-medium text-foreground">No seed phrase.</span>{" "}
            Face ID, Touch ID, Windows Hello or a security key authorizes every
            sign-in.
          </li>
          <li className="rounded-2xl bg-card/80 p-4">
            <span className="font-medium text-foreground">One passkey, one account.</span>{" "}
            The smart account address is derived from your credential and verified
            against the deployment transaction on Stellar testnet.
          </li>
          <li className="rounded-2xl bg-card/80 p-4">
            <span className="font-medium text-foreground">Testnet only.</span>{" "}
            Passkey recovery is not enabled yet; use testnet funds only.
          </li>
        </ul>
      </div>
      <SignUpForm />
    </div>
  );
}
