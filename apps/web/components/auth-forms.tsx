"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Fingerprint } from "lucide-react";

import { Button, Card, Field, Input, Spinner } from "@/components/ui";
import {
  browserSupportsPasskeys,
  registerPasskeyAccount,
  signInWithPasskey,
} from "@/lib/passkey-client";

function safeNextPath(next: string | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/send";
  return next;
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function SignUpForm() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) setSupported(browserSupportsPasskeys());
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const trimmed = displayName.trim();
    if (trimmed.length < 2) {
      setError("Enter a display name between 2 and 80 characters.");
      return;
    }

    setLoading(true);
    try {
      await registerPasskeyAccount(trimmed);
      router.push("/send");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Passkey account creation failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field
          label="Display name"
          hint="Shown on your sender console and receipts"
        >
          <Input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Juan Dela Cruz"
            autoComplete="name"
            maxLength={80}
            required
          />
        </Field>

        {supported === false ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-warning/10 p-3 text-xs leading-5 text-warning"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            This browser does not support passkeys. Use a recent Chrome, Safari,
            Edge or Firefox with a platform authenticator.
          </p>
        ) : null}

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={loading || supported === false}
          aria-busy={loading}
        >
          {loading ? (
            <Spinner />
          ) : (
            <Fingerprint className="h-4 w-4" aria-hidden="true" />
          )}
          {loading ? "Creating passkey and smart account…" : "Create account with passkey"}
          {!loading ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
        </Button>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-danger/10 p-3 text-xs leading-5 text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        <p className="rounded-xl bg-background/60 p-3 text-xs leading-5 text-muted-foreground">
          One passkey becomes both your Tuláy login and the signer of your
          Stellar C… smart account. The passkey private key stays on your device;
          losing it currently means losing access to this account.
        </p>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/sign-in"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Sign in with passkey
          </Link>
        </p>
      </form>
    </Card>
  );
}

export function SignInForm({ next }: { next?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) setSupported(browserSupportsPasskeys());
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSignIn() {
    setError(null);
    setLoading(true);
    try {
      await signInWithPasskey();
      router.push(safeNextPath(next));
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "Passkey sign-in failed."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <div className="space-y-5">
        {supported === false ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-warning/10 p-3 text-xs leading-5 text-warning"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            This browser does not support passkeys. Use a recent Chrome, Safari,
            Edge or Firefox with a platform authenticator.
          </p>
        ) : null}

        <Button
          type="button"
          size="lg"
          className="w-full"
          onClick={handleSignIn}
          disabled={loading || supported === false}
          aria-busy={loading}
        >
          {loading ? (
            <Spinner />
          ) : (
            <Fingerprint className="h-4 w-4" aria-hidden="true" />
          )}
          {loading ? "Waiting for your passkey…" : "Sign in with passkey"}
          {!loading ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
        </Button>

        {error ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-danger/10 p-3 text-xs leading-5 text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        <p className="text-center text-sm text-muted-foreground">
          New to Tuláy?{" "}
          <Link
            href="/sign-up"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Create account with passkey
          </Link>
        </p>
      </div>
    </Card>
  );
}
