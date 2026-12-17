"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  Fingerprint,
  Link2,
  LockKeyhole,
  Plus,
  QrCode,
  Trash2,
} from "lucide-react";

import { Badge, Button, Card, Divider, Field, Input, Spinner, Stat } from "@/components/ui";
import { FlowSteps } from "@/components/flow-steps";
import {
  CORRIDOR_CODES,
  CORRIDORS,
  DEFAULT_RECIPIENT_ADDRESS,
  corridorConfig,
  formatDate,
  formatLocalCurrency,
  formatUsdc,
  shortAddress,
  type CorridorCode,
} from "@/lib/format";
import { confirmActionWithPasskey, signOut } from "@/lib/passkey-client";
import type {
  EscrowView,
  MilestoneInput,
  ReceiptView,
  SavedEscrow,
} from "@/lib/types";
import { cn } from "@/lib/utils";

type EscrowPreset = {
  key: string;
  label: string;
  title: string;
  description: string;
  /** Small amounts that fit the funded testnet treasury for a live stage run. */
  milestones: MilestoneInput[];
};

const ESCROW_PRESETS: EscrowPreset[] = [
  {
    key: "family",
    label: "Family remittance",
    title: "Family support and education for Maria",
    description:
      "Goal-protected family remittance: each tranche is released only when the milestone is real.",
    milestones: [
      { description: "Family support — first tranche", amountUsdc: 5 },
      { description: "Living costs and utilities", amountUsdc: 5 },
      { description: "Education — final tranche", amountUsdc: 5 },
    ],
  },
  {
    key: "work",
    label: "Remote work",
    title: "Design sprint milestones for a global client",
    description:
      "Borderless remote-work escrow: a client releases each deliverable to a contractor abroad.",
    milestones: [
      { description: "Discovery and wireframes", amountUsdc: 5 },
      { description: "Production design", amountUsdc: 5 },
      { description: "Handoff and support", amountUsdc: 5 },
    ],
  },
  {
    key: "merchant",
    label: "Merchant pay",
    title: "Inventory and supplier payments",
    description:
      "Global QR merchant settlement: inventory, logistics and final delivery paid in tranches.",
    milestones: [
      { description: "Inventory deposit", amountUsdc: 10 },
      { description: "Logistics and delivery", amountUsdc: 5 },
    ],
  },
];

function presetMilestones(preset: EscrowPreset): MilestoneInput[] {
  return preset.milestones.map((milestone) => ({ ...milestone }));
}

function apiErrorMessage(
  payload: { error?: string; hint?: string },
  fallback: string,
): string {
  return [payload.error, payload.hint].filter(Boolean).join(" — ") || fallback;
}

export function SenderConsole({
  user,
  initialEscrows = [],
  initialReceipt = null,
}: {
  user: { displayName: string; smartAccountId: string };
  initialEscrows?: SavedEscrow[];
  initialReceipt?: ReceiptView | null;
}) {
  const sender = user.smartAccountId;
  const [savedEscrows, setSavedEscrows] =
    useState<SavedEscrow[]>(initialEscrows);
  const [signingOut, setSigningOut] = useState(false);

  const [recipientName, setRecipientName] = useState("Maria Santos");
  const [recipientAddress, setRecipientAddress] = useState(DEFAULT_RECIPIENT_ADDRESS);
  const [title, setTitle] = useState(
    initialEscrows[0]?.escrow.title ?? ESCROW_PRESETS[0].title,
  );
  const [description, setDescription] = useState(
    initialEscrows[0]?.escrow.description ?? ESCROW_PRESETS[0].description,
  );
  const [payoutCorridor, setPayoutCorridor] = useState<CorridorCode>(
    initialEscrows[0]?.escrow.corridor ?? "PH",
  );
  const [milestones, setMilestones] = useState<MilestoneInput[]>(() => {
    const initial = initialEscrows[0]?.escrow.milestones;
    return initial && initial.length > 0
      ? initial.map((milestone) => ({
          description: milestone.description,
          amountUsdc: milestone.amountUsdc,
        }))
      : presetMilestones(ESCROW_PRESETS[0]);
  });
  const corridor = corridorConfig(payoutCorridor);

  const [escrow, setEscrow] = useState<EscrowView | null>(
    initialEscrows[0]?.escrow ?? null,
  );
  const [escrowError, setEscrowError] = useState<string | null>(null);
  const [escrowLoading, setEscrowLoading] = useState(false);

  const [releaseIndex, setReleaseIndex] = useState<number | null>(null);
  const [released, setReleased] = useState<number[]>(
    initialEscrows[0]?.released ?? [],
  );
  const [releaseNotice, setReleaseNotice] = useState<string | null>(null);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [releaseLink, setReleaseLink] = useState<string | null>(null);
  const [releaseTxHash, setReleaseTxHash] = useState<string | null>(null);
  const [releaseExplorerUrl, setReleaseExplorerUrl] = useState<string | null>(
    null,
  );
  const [fystackSettlementId, setFystackSettlementId] = useState<string | null>(
    null,
  );
  const [custodyStatus, setCustodyStatus] = useState<string | null>(null);

  const [receipt, setReceipt] = useState<ReceiptView | null>(initialReceipt);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);

  const total = useMemo(
    () => milestones.reduce((sum, milestone) => sum + Number(milestone.amountUsdc || 0), 0),
    [milestones],
  );

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
    window.location.href = "/";
  }

  function clearTransientNotices() {
    setReleaseNotice(null);
    setReleaseError(null);
    setReleaseLink(null);
    setReleaseTxHash(null);
    setReleaseExplorerUrl(null);
    setFystackSettlementId(null);
    setCustodyStatus(null);
  }

  function openSavedEscrow(saved: SavedEscrow) {
    setEscrow(saved.escrow);
    setReleased(saved.released);
    setEscrowError(null);
    setReceipt(null);
    setReceiptError(null);
    clearTransientNotices();
    void loadReceipt(saved.escrow.engagementId);
  }

  function applyPreset(preset: EscrowPreset) {
    setTitle(preset.title);
    setDescription(preset.description);
    setMilestones(presetMilestones(preset));
    setEscrow(null);
    setReleased([]);
    setReceipt(null);
    setReleaseNotice(`Loaded the “${preset.label}” preset.`);
    setEscrowError(null);
    clearTransientNotices();
  }

  function updateMilestone(index: number, patch: Partial<MilestoneInput>) {
    setMilestones((current) =>
      current.map((milestone, i) =>
        i === index ? { ...milestone, ...patch } : milestone,
      ),
    );
  }

  async function createEscrow() {
    if (milestones.length === 0 || total <= 0) {
      setEscrowError("Add at least one milestone with a positive amount.");
      return;
    }

    setEscrowLoading(true);
    setEscrowError(null);
    clearTransientNotices();
    setReceipt(null);
    setReleaseNotice(null);

    try {
      const response = await fetch("/api/remittance/create-escrow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          engagementId: `tulay-${Date.now()}`,
          title,
          description,
          recipientAddress,
          corridor: payoutCorridor,
          milestones,
        }),
      });

      if (response.status === 401) {
        window.location.href = "/sign-in?next=/send";
        return;
      }

      const payload = (await response.json()) as {
        ok?: boolean;
        escrow?: EscrowView;
        error?: string;
        hint?: string;
      };

      if (!response.ok || !payload.escrow) {
        throw new Error(apiErrorMessage(payload, "Escrow creation failed."));
      }

      setEscrow(payload.escrow);
      setReleased([]);
      const created = payload.escrow;
      setSavedEscrows((current) => [
        { escrow: created, released: [] },
        ...current.filter(
          (item) => item.escrow.engagementId !== created.engagementId,
        ),
      ].slice(0, 10));
    } catch (error) {
      setEscrowError(
        error instanceof Error ? error.message : "Escrow creation failed.",
      );
    } finally {
      setEscrowLoading(false);
    }
  }

  async function releaseMilestone(index: number) {
    if (!escrow) return;

    setReleaseIndex(index);
    setReleaseError(null);
    setReleaseNotice(null);
    setReleaseLink(null);
    setReleaseTxHash(null);
    setReleaseExplorerUrl(null);
    setFystackSettlementId(null);
    setCustodyStatus(null);

    try {
      const stepUpToken = await confirmActionWithPasskey({
        action: "release",
        contractId: escrow.contractId,
        escrowId: escrow.engagementId,
        milestoneIndex: index,
      });

      const response = await fetch("/api/remittance/release", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractId: escrow.contractId,
          escrowId: escrow.engagementId,
          milestoneIndex: index,
          amountUsdc: escrow.milestones[index]?.amountUsdc ?? 0,
          releaseSigner: escrow.approver,
          stepUpToken,
        }),
      });

      if (response.status === 401) {
        window.location.href = "/sign-in?next=/send";
        return;
      }

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        hint?: string;
        requiresSignature?: boolean;
        unsignedXdr?: string;
        txHash?: string;
        explorerUrl?: string;
        fystackSettlementId?: string;
        custodyStatus?: string;
        treasuryUsdc?: number;
      };

      if (!response.ok || !payload.ok) {
        throw new Error(apiErrorMessage(payload, "Release failed."));
      }

      if (payload.requiresSignature) {
        setReleaseNotice(
          "Trustless Work built the release XDR for the platform G... signer, but STELLAR_PLATFORM_SECRET is not configured on the host.",
        );
        return;
      }

      setReleased((current) =>
        current.includes(index) ? current : [...current, index],
      );
      setSavedEscrows((current) =>
        current.map((item) =>
          item.escrow.engagementId === escrow.engagementId &&
          !item.released.includes(index)
            ? { ...item, released: [...item.released, index] }
            : item,
        ),
      );
      setReleaseLink(
        `/cashout?escrowId=${encodeURIComponent(escrow.engagementId)}&milestone=${index}`,
      );
      setReleaseTxHash(payload.txHash ?? null);
      setReleaseExplorerUrl(payload.explorerUrl ?? null);
      setFystackSettlementId(payload.fystackSettlementId ?? null);
      setCustodyStatus(payload.custodyStatus ?? null);
      setReleaseNotice(
        `Release submitted. Fystack custody: ${payload.custodyStatus ?? "pending"}. Fetching the on-chain receipt…`,
      );
      await loadReceipt(escrow.engagementId);
    } catch (error) {
      setReleaseError(
        error instanceof Error ? error.message : "Milestone release failed.",
      );
    } finally {
      setReleaseIndex(null);
    }
  }

  async function loadReceipt(escrowId: string) {
    setReceiptLoading(true);
    setReceiptError(null);

    try {
      const response = await fetch(
        `/api/remittance/receipt?escrowId=${encodeURIComponent(escrowId)}`,
      );
      if (response.status === 401) {
        window.location.href = `/sign-in?next=${encodeURIComponent(
          window.location.pathname + window.location.search,
        )}`;
        return;
      }
      const payload = (await response.json()) as {
        ok?: boolean;
        receipt?: ReceiptView;
        error?: string;
        hint?: string;
      };

      if (!response.ok || !payload.receipt) {
        setReceiptError(payload.hint ?? payload.error ?? "No receipt found.");
        return;
      }

      setReceipt(payload.receipt);
    } catch (error) {
      setReceiptError(
        error instanceof Error ? error.message : "Could not load the receipt.",
      );
    } finally {
      setReceiptLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <h1 className="max-w-2xl font-serif text-3xl leading-tight tracking-[-0.03em] sm:text-4xl lg:text-5xl">
            Lock a cross-border payment from your smart account.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
            Split a family remittance, remote-work grant, or merchant payment
            into milestones. The sender keeps control of every tranche; the
            recipient cashes out to a local QR.
          </p>
        </div>
        <div className="max-w-xs rounded-2xl bg-card/80 p-4 text-xs leading-5 text-muted-foreground">
          <p className="font-semibold text-foreground">Live testnet</p>
          <p className="mt-1">
            Passkey smart account + platform relayer. Small testnet USDC
            amounts from the platform treasury.
          </p>
        </div>
      </div>

      <FlowSteps
        className="mt-9"
        steps={[
          {
            label: "Account",
            detail: "Passkey session",
            status: "done",
          },
          {
            label: "Milestones",
            detail: "Tranches and recipient",
            status: escrow ? "done" : "current",
          },
          {
            label: "Escrow",
            detail: "Trustless Work lock",
            status: escrow ? "done" : "todo",
          },
          {
            label: "Receipt",
            detail: "Reflector-attested FX",
            status: receipt ? "done" : escrow ? "current" : "todo",
          },
        ]}
      />

      <div className="mt-9 grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <div className="contents">
          <Card className="p-6 sm:p-7 lg:col-span-2">
            <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr] lg:items-center">
              <div>
                <h2 className="font-serif text-xl sm:text-2xl">
                  Passkey smart account connected
                </h2>
                <p className="mt-2 max-w-[65ch] text-sm leading-6 text-muted-foreground">
                  You are signed in as{" "}
                  <span className="font-medium text-foreground">
                    {user.displayName}
                  </span>
                  . Your passkey session authorizes this console; the passkey
                  itself stays on your device.
                </p>
              </div>

              <div className="rounded-2xl bg-background/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">
                      Smart wallet
                    </p>
                    <p className="mt-1 font-mono text-sm text-foreground">
                      {shortAddress(sender, 8)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {user.displayName} · C... contract account
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Signed in
                    </Badge>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleSignOut}
                      disabled={signingOut}
                    >
                      {signingOut ? "Signing out…" : "Sign out"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {savedEscrows.length > 0 ? (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Saved escrows
                </span>
                {savedEscrows.slice(0, 5).map((saved) => (
                  <Button
                    key={saved.escrow.engagementId}
                    type="button"
                    size="sm"
                    variant={
                      escrow?.engagementId === saved.escrow.engagementId
                        ? "primary"
                        : "secondary"
                    }
                    onClick={() => openSavedEscrow(saved)}
                  >
                    {saved.escrow.title}
                  </Button>
                ))}
              </div>
            ) : null}
          </Card>

          <Card className="p-6 sm:p-7 lg:col-start-1 lg:row-start-2 lg:row-span-3">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl">What are you sending?</h2>
              <p className="mt-2 max-w-[65ch] text-sm leading-6 text-muted-foreground">
                Choose a preset, set the payout corridor, and split the total
                into milestones you can release one at a time.
              </p>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {ESCROW_PRESETS.map((preset) => (
                <Button
                  key={preset.key}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => applyPreset(preset)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            <p className="mt-3 max-w-[64ch] rounded-xl bg-info/10 p-3 text-xs leading-5 text-info">
              Live testnet presets total 15 USDC so the platform treasury can
              fund the escrow and cover the Gaian cash-out. The platform G...
              relayer signs the escrow and receipt.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Recipient name">
                <Input
                  value={recipientName}
                  onChange={(event) => setRecipientName(event.target.value)}
                  placeholder="Maria Santos"
                />
              </Field>
              <Field label="Recipient Stellar address" hint="G... settlement wallet">
                <Input
                  value={recipientAddress}
                  onChange={(event) => setRecipientAddress(event.target.value)}
                  placeholder="G..."
                  className="font-mono text-base sm:text-sm"
                />
              </Field>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field
                label="Payout corridor"
                hint={`${corridor.rail} · ${corridor.currency}`}
              >
                <select
                  value={payoutCorridor}
                  onChange={(event) =>
                    setPayoutCorridor(event.target.value as CorridorCode)
                  }
                  className="h-11 w-full rounded-xl border border-border bg-card px-3.5 text-base text-foreground outline-none focus:border-primary focus:ring-4 focus:ring-primary/15 sm:text-sm"
                >
                  {CORRIDOR_CODES.map((code) => {
                    const item = CORRIDORS[code];
                    return (
                      <option key={code} value={code}>
                        {item.flag} {item.rail} · {item.status}
                      </option>
                    );
                  })}
                </select>
              </Field>
              <Field label="Escrow title">
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Family support and education"
                />
              </Field>
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Milestones
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setMilestones((current) => [
                      ...current,
                      {
                        description: "New milestone",
                        amountUsdc: 5,
                      },
                    ])
                  }
                >
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>

              {milestones.map((milestone, index) => (
                <div
                  key={index}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-2xl bg-background/60 p-3 sm:grid-cols-[1fr_7rem_2.75rem] sm:items-center sm:gap-2.5"
                >
                  <Input
                    value={milestone.description}
                    onChange={(event) =>
                      updateMilestone(index, { description: event.target.value })
                    }
                    placeholder="Milestone description"
                    aria-label={`Milestone ${index + 1} description`}
                    className="col-span-2 border-transparent bg-transparent px-2 shadow-none sm:col-span-1"
                  />
                  <div className="relative">
                    <Input
                      type="number"
                      min={1}
                      step="0.01"
                      value={milestone.amountUsdc}
                      onChange={(event) =>
                        updateMilestone(index, {
                          amountUsdc: Number(event.target.value),
                        })
                      }
                      aria-label={`Milestone ${index + 1} amount in USDC`}
                      className="border-transparent bg-transparent pr-12 text-right font-mono shadow-none"
                    />
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold uppercase text-muted-foreground">
                      USDC
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-11 w-11 p-0 text-muted-foreground hover:text-danger"
                    onClick={() =>
                      setMilestones((current) =>
                        current.length === 1
                          ? current
                          : current.filter((_, i) => i !== index),
                      )
                    }
                    aria-label={`Remove milestone ${index + 1}`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </div>

            <Divider className="my-5" />

            <div className="flex flex-wrap items-end justify-between gap-4">
              <Stat
                label="Escrow total"
                value={`${formatUsdc(total)} USDC`}
                detail={`${milestones.length} milestone${milestones.length === 1 ? "" : "s"} · release one at a time`}
              />
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Indicative {corridor.currency}
                </p>
                <p className="mt-1 font-serif text-2xl">
                  {formatLocalCurrency(
                    total * corridor.indicativeRate,
                    payoutCorridor,
                  )}
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  at the Gaian {corridor.rail} quote, not a guarantee
                </p>
              </div>
            </div>

            <Button
              className="mt-6 w-full"
              size="lg"
              onClick={createEscrow}
              disabled={escrowLoading}
              aria-busy={escrowLoading}
            >
              {escrowLoading ? <Spinner /> : <LockKeyhole className="h-4 w-4" aria-hidden="true" />}
              {escrowLoading ? "Locking escrow…" : "Lock USDC in escrow"}
              {!escrowLoading ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
            </Button>

            {escrowError ? (
              <p role="alert" className="mt-3 flex items-start gap-2 text-xs leading-5 text-danger">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {escrowError}
              </p>
            ) : null}
          </Card>
        </div>

        <div className="contents">
          <Card className="p-6 sm:p-7 lg:col-start-2 lg:row-start-2">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl">
                {escrow ? "Locked and visible" : "Nothing locked yet"}
              </h2>
              <p className="mt-2 max-w-[62ch] text-sm leading-6 text-muted-foreground">
                {escrow
                  ? "Every milestone stays in the escrow contract until you release it."
                  : "Pick a saved escrow or fill in the form on the left, then lock the total. This panel will show the live escrow state."}
              </p>
            </div>

            {escrow ? (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="success">Live testnet</Badge>
                  <Badge tone={escrow.status === "funded" ? "success" : "info"}>
                    {escrow.status.replaceAll("_", " ")}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(escrow.contractId)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border px-3 font-mono text-xs text-muted-foreground hover:text-foreground"
                    aria-label="Copy escrow contract ID"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    {shortAddress(escrow.contractId, 6)}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4 rounded-2xl bg-background/60 p-4">
                  <Stat label="Total" value={`${formatUsdc(escrow.totalUsdc)} USDC`} />
                  <Stat label="Recipient" value={recipientName} detail={shortAddress(escrow.recipient)} />
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  Escrow signer:{" "}
                  <span className="font-mono text-foreground">
                    {shortAddress(escrow.approver)}
                  </span>{" "}
                  · G... platform relayer. Trustless Work V2 does not accept a
                  C... approver.
                </p>

                {escrow.bridgeReceipt ? (
                  <div className="rounded-xl bg-background/60 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-foreground">
                        TulayBridge receipt
                      </p>
                      <Badge tone="success">On-chain</Badge>
                    </div>
                    <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                      {escrow.bridgeReceipt.eventTopic} ·{" "}
                      {shortAddress(escrow.bridgeReceipt.txHash, 10)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                      {escrow.bridgeReceipt.explorerUrl ? (
                        <a
                          href={escrow.bridgeReceipt.explorerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-10 items-center gap-1 font-medium text-foreground underline underline-offset-4"
                        >
                          Stellar Expert <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-muted-foreground">
                          On-chain receipt · explorer link unavailable after restart
                        </span>
                      )}
                      <span className="font-mono text-muted-foreground">
                        {escrow.bridgeReceipt.payoutRail}
                      </span>
                    </div>
                  </div>
                ) : escrow.bridgeReceiptError ? (
                  <p role="alert" className="rounded-xl bg-warning/10 p-3 text-xs leading-5 text-warning">
                    Escrow funded, but the TulayBridge receipt failed:{" "}
                    {escrow.bridgeReceiptError}
                  </p>
                ) : null}

                <div className="space-y-2.5">
                  {escrow.milestones.map((milestone) => {
                    const isReleased = released.includes(milestone.index);
                    return (
                      <div
                        key={milestone.index}
                        className={cn(
                          "rounded-2xl p-3",
                          isReleased ? "bg-success/10" : "bg-background/60",
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {milestone.description}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Tranche {milestone.index + 1} · {formatUsdc(milestone.amountUsdc)} USDC
                            </p>
                          </div>
                          {isReleased ? (
                            <Badge tone="success">Released</Badge>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => releaseMilestone(milestone.index)}
                              disabled={releaseIndex !== null}
                              aria-busy={releaseIndex === milestone.index}
                            >
                              {releaseIndex === milestone.index ? (
                                <Spinner />
                              ) : (
                                <Fingerprint className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              Release
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {releaseNotice ? (
                  <p role="status" aria-live="polite" className="rounded-xl bg-success/10 p-3 text-xs leading-5 text-success">
                    {releaseNotice}
                  </p>
                ) : null}

                {releaseLink ? (
                  <div className="rounded-xl bg-success/10 p-3 text-xs leading-5">
                    <a
                      href={releaseLink}
                      className="inline-flex min-h-11 items-center gap-2 font-semibold text-success underline underline-offset-4"
                    >
                      Cash out this tranche <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      {fystackSettlementId ? (
                        <span className="inline-flex items-center gap-1">
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Fystack {shortAddress(fystackSettlementId, 8)}
                        </span>
                      ) : null}
                      {custodyStatus ? (
                        <span>Custody: {custodyStatus}</span>
                      ) : null}
                      {releaseExplorerUrl ? (
                        <a
                          href={releaseExplorerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-10 items-center gap-1 font-medium text-foreground underline underline-offset-4"
                        >
                          Release tx <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : releaseTxHash ? (
                        <span className="break-all font-mono">
                          Release {shortAddress(releaseTxHash, 8)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {releaseError ? (
                  <p role="alert" className="flex items-start gap-2 rounded-xl bg-danger/10 p-3 text-xs leading-5 text-danger">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {releaseError}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="mt-5 rounded-2xl bg-background/50 p-6 text-center">
                <LockKeyhole className="mx-auto h-7 w-7 text-muted-foreground" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-foreground">
                  The escrow will appear here
                </p>
                <p className="mx-auto mt-1 max-w-[52ch] text-xs leading-5 text-muted-foreground">
                  Define the tranches, then lock the total. The platform G...
                  relayer submits the Trustless Work escrow and TulayBridge
                  receipt on behalf of your signed-in account.
                </p>
              </div>
            )}
          </Card>

          <Card className="p-6 sm:p-7 lg:col-start-2 lg:row-start-3">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl">Reflector receipt</h2>
              <p className="mt-2 max-w-[60ch] text-sm leading-6 text-muted-foreground">
                FX, with a timestamp. TulayBridge records the oracle price and
                ledger time without moving funds.
              </p>
            </div>

            {receiptLoading ? (
              <div className="mt-5 flex items-center gap-2 text-sm text-muted-foreground" role="status" aria-live="polite">
                <Spinner /> Reading TulayBridge…
              </div>
            ) : receipt ? (
              <div className="mt-5 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="success">On-chain</Badge>
                  <span className="font-mono text-xs text-muted-foreground">
                    {receipt.payoutRail}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs uppercase tracking-[0.1em] text-muted-foreground">
                      Amount
                    </p>
                    <p className="mt-1 font-mono">{receipt.usdcAmount} USDC</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-[0.1em] text-muted-foreground">
                      Oracle tick
                    </p>
                    <p className="mt-1 font-mono">
                      {formatDate(Number(receipt.oracleTimestamp))}
                    </p>
                  </div>
                </div>
                <p className="max-w-[62ch] text-xs leading-5 text-muted-foreground">
                  The receipt stores the oracle price, decimals, tick timestamp
                  and the ledger time it was recorded. It does not move funds;
                  Trustless Work is the custody layer.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-3 text-sm leading-6 text-muted-foreground">
                <p className="max-w-[62ch]">
                  Release a tranche to record a receipt in{" "}
                  <span className="font-mono text-xs text-foreground">
                    TulayBridge
                  </span>
                  .
                </p>
                {receiptError ? (
                  <p role="alert" className="rounded-xl bg-background/60 p-3 text-xs leading-5">
                    {receiptError}
                  </p>
                ) : null}
              </div>
            )}
          </Card>

          <Card className="p-5 lg:col-start-2 lg:row-start-4">
            <h2 className="font-serif text-xl">Next step</h2>
            <p className="mt-2 max-w-[60ch] text-sm leading-6 text-muted-foreground">
              After a release, open the{" "}
              <a href="/cashout" className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4">
                cash-out flow
              </a>{" "}
              and scan the QR payload. Gaian will quote {corridor.currency} through
              the {corridor.rail} rail, take the on-chain Stellar payment, and
              show the settlement timeline.
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <QrCode className="h-4 w-4 text-accent" aria-hidden="true" />
              Sample QR payload is prefilled on the next page
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
