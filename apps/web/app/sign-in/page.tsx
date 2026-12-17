import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { SignInForm } from "@/components/auth-forms";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Tuláy with your passkey.",
};

function safeNextPath(next: string | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/send";
  return next;
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const nextParam =
    typeof params.next === "string" ? params.next : undefined;
  const target = safeNextPath(nextParam);

  const user = await getCurrentUser();
  if (user) redirect(target);

  return (
    <div className="mx-auto grid max-w-4xl gap-8 px-5 py-12 sm:px-8 sm:py-16">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Welcome back
        </p>
        <h1 className="mt-3 max-w-xl font-serif text-3xl leading-tight tracking-[-0.03em] sm:text-4xl">
          Sign in with your passkey.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
          Use the passkey you registered for Tuláy. We issue a server challenge,
          verify the signed assertion against your stored credential, and open an
          HTTP-only session cookie.
        </p>
      </div>
      <div className="max-w-md">
        <SignInForm next={target} />
      </div>
    </div>
  );
}
