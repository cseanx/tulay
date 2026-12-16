"use client";

import { useEffect, useState } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";

import { Button, Spinner } from "@/components/ui";

const isDemo = process.env.NEXT_PUBLIC_TULAY_DEMO !== "0";

type AccessState = {
  required: boolean;
  configured: boolean;
  authorized: boolean;
};

export function StageAccessGate() {
  const [state, setState] = useState<AccessState | null>(
    isDemo ? null : { required: true, configured: true, authorized: false },
  );
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        setOpen(false);
        setCode("");
        setError(null);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting]);

  useEffect(() => {
    if (isDemo) return;

    let cancelled = false;

    fetch("/api/remittance/access")
      .then((response) => response.json())
      .then((payload: Partial<AccessState> & { ok?: boolean }) => {
        if (cancelled) return;
        setState({
          required: Boolean(payload.required),
          configured: Boolean(payload.configured),
          authorized: Boolean(payload.authorized),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setState({ required: true, configured: true, authorized: false });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (isDemo || !state) return null;

  if (!state.required) {
    return (
      <span className="hidden items-center gap-1.5 text-xs font-medium text-success sm:inline-flex">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Open demo
      </span>
    );
  }

  if (state.authorized) {
    return (
      <span
        className="hidden items-center gap-1.5 text-xs font-medium text-success sm:inline-flex"
        title="This browser is unlocked for live testnet actions"
      >
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Live unlocked
      </span>
    );
  }

  async function unlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/remittance/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        hint?: string;
      };

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error ?? payload.hint ?? "Unlock failed.");
      }

      setOpen(false);
      setCode("");
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unlock failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        aria-haspopup="dialog"
      >
        <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="sm:hidden">Unlock</span>
        <span className="hidden sm:inline">Unlock live</span>
      </Button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102a2a]/45 p-5">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="stage-access-title"
            className="w-full max-w-sm rounded-[2rem] border border-border bg-card p-6 text-card-foreground shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Live testnet mode
                </p>
                <h2 id="stage-access-title" className="mt-2 font-serif text-2xl">
                  Unlock the stage demo
                </h2>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <LockKeyhole className="h-5 w-5" />
              </span>
            </div>

            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Live actions spend testnet USDC from the platform treasury. Enter
              the stage access code to authorize this browser for 12 hours.
            </p>

            {!state.configured ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-warning/20 bg-warning/5 p-3 text-xs leading-5 text-warning"
              >
                Stage access is not configured on this deployment yet. Ask the
                operator to set{" "}
                <span className="font-mono">TULAY_STAGE_ACCESS_CODE</span> and
                restart the server.
              </p>
            ) : (
              <form className="mt-4 space-y-3" onSubmit={unlock}>
                <label className="block space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    Stage access code
                  </span>
                  <input
                    type="password"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    autoComplete="off"
                    autoFocus
                    required
                    aria-label="Stage access code"
                    className="h-11 w-full rounded-xl border border-border bg-card px-3.5 text-base text-foreground outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 sm:text-sm"
                  />
                </label>

                {error ? (
                  <p
                    role="alert"
                    className="rounded-xl border border-danger/20 bg-danger/5 p-3 text-xs leading-5 text-danger"
                  >
                    {error}
                  </p>
                ) : null}

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setOpen(false);
                      setCode("");
                      setError(null);
                    }}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting || !code.trim()}>
                    {submitting ? <Spinner /> : <LockKeyhole className="h-4 w-4" />}
                    {submitting ? "Unlocking…" : "Unlock"}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
