"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogOut, UserRound } from "lucide-react";

import {
  fetchSessionUser,
  signOut,
  type AuthClientUser,
} from "@/lib/passkey-client";
import { shortAddress } from "@/lib/format";

export function HeaderAccount() {
  const [user, setUser] = useState<AuthClientUser | null | undefined>(
    undefined,
  );
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSessionUser()
      .then((next) => {
        if (active) setUser(next);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  if (user === undefined) {
    return <span className="h-11 w-20" aria-hidden="true" />;
  }

  if (!user) {
    return (
      <Link
        href="/sign-in"
        className="inline-flex h-11 items-center justify-center rounded-full border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted/70"
      >
        Sign in
      </Link>
    );
  }

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    window.location.href = "/";
  }

  return (
    <div className="flex items-center gap-2">
      <span
        className="hidden items-center gap-1.5 text-xs text-muted-foreground md:inline-flex"
        title={user.smartAccountId}
      >
        <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="max-w-28 truncate font-medium text-foreground">
          {user.displayName}
        </span>
        <span className="font-mono">{shortAddress(user.smartAccountId, 4)}</span>
      </span>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="inline-flex h-11 items-center gap-1.5 rounded-full border border-border px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/70 disabled:opacity-50"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        {signingOut ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );
}
