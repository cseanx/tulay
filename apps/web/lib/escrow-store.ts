import "server-only";

import { and, asc, desc, eq, inArray } from "drizzle-orm";

import { getDb } from "./db";
import { escrows, milestones } from "./db/schema";
import type { CorridorCode } from "./format";
import type { EscrowMilestone, EscrowView } from "./types";

export type StoredMilestone = {
  index: number;
  description: string;
  amountUsdc: number;
  status: string;
  receiver: string;
};

export type StoredEscrow = {
  id: string;
  userId: string;
  engagementId: string;
  contractId: string;
  title: string;
  description: string;
  corridor: CorridorCode;
  sender: string;
  recipient: string;
  approver: string;
  totalUsdc: number;
  status: EscrowView["status"];
  deployTxHash: string | null;
  fundTxHash: string | null;
  createdAt: string;
  milestones: StoredMilestone[];
};

type EscrowRow = typeof escrows.$inferSelect;
type MilestoneRow = typeof milestones.$inferSelect;

function milestoneRowToStored(row: MilestoneRow): StoredMilestone {
  return {
    index: row.index,
    description: row.description,
    amountUsdc: Number(row.amountUsdc),
    status: row.status,
    receiver: row.receiver,
  };
}

function toStoredEscrow(
  row: EscrowRow,
  milestoneRows: MilestoneRow[],
): StoredEscrow {
  return {
    id: row.id,
    userId: row.userId,
    engagementId: row.engagementId,
    contractId: row.contractId,
    title: row.title,
    description: row.description,
    corridor: row.corridor as CorridorCode,
    sender: row.sender,
    recipient: row.recipient,
    approver: row.approver,
    totalUsdc: Number(row.totalUsdc),
    status: row.status as EscrowView["status"],
    deployTxHash: row.deployTxHash,
    fundTxHash: row.fundTxHash,
    createdAt: row.createdAt.toISOString(),
    milestones: milestoneRows.map(milestoneRowToStored),
  };
}

function milestoneStatus(
  status: string,
): EscrowMilestone["status"] {
  return status === "released" || status === "approved" ? status : "pending";
}

export function toEscrowView(stored: StoredEscrow): EscrowView {
  return {
    engagementId: stored.engagementId,
    contractId: stored.contractId,
    title: stored.title,
    description: stored.description,
    sender: stored.sender,
    recipient: stored.recipient,
    approver: stored.approver,
    totalUsdc: stored.totalUsdc,
    milestones: stored.milestones.map((milestone) => ({
      index: milestone.index,
      description: milestone.description,
      amountUsdc: milestone.amountUsdc,
      status: milestoneStatus(milestone.status),
      receiver: milestone.receiver,
    })),
    status: stored.status,
    createdAt: stored.createdAt,
    corridor: stored.corridor,
    deployTxHash: stored.deployTxHash ?? undefined,
    fundTxHash: stored.fundTxHash ?? undefined,
  };
}

export async function createEscrowRecord(input: {
  userId: string;
  engagementId: string;
  contractId: string;
  title: string;
  description: string;
  corridor: CorridorCode;
  sender: string;
  recipient: string;
  approver: string;
  totalUsdc: number;
  status: EscrowView["status"];
  deployTxHash?: string;
  fundTxHash?: string;
  createdAt?: string;
  milestones: Array<{
    index: number;
    description: string;
    amountUsdc: number;
    receiver: string;
  }>;
}): Promise<StoredEscrow> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(escrows)
      .values({
        userId: input.userId,
        engagementId: input.engagementId,
        contractId: input.contractId,
        title: input.title,
        description: input.description,
        corridor: input.corridor,
        sender: input.sender,
        recipient: input.recipient,
        approver: input.approver,
        totalUsdc: String(input.totalUsdc),
        status: input.status,
        deployTxHash: input.deployTxHash ?? null,
        fundTxHash: input.fundTxHash ?? null,
        createdAt: input.createdAt ? new Date(input.createdAt) : new Date(),
        updatedAt: new Date(),
      })
      .returning();

    if (input.milestones.length > 0) {
      await tx.insert(milestones).values(
        input.milestones.map((milestone) => ({
          escrowId: row.id,
          index: milestone.index,
          description: milestone.description,
          amountUsdc: String(milestone.amountUsdc),
          receiver: milestone.receiver,
          status: "pending",
        })),
      );
    }

    const milestoneRows = await tx
      .select()
      .from(milestones)
      .where(eq(milestones.escrowId, row.id))
      .orderBy(asc(milestones.index));

    return toStoredEscrow(row, milestoneRows);
  });
}

export async function getOwnedEscrow(
  userId: string,
  match: { engagementId?: string | null; contractId?: string | null },
): Promise<StoredEscrow | null> {
  if (!match.engagementId && !match.contractId) return null;

  const conditions = [eq(escrows.userId, userId)];
  if (match.engagementId) {
    conditions.push(eq(escrows.engagementId, match.engagementId));
  }
  if (match.contractId) {
    conditions.push(eq(escrows.contractId, match.contractId));
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(escrows)
    .where(and(...conditions))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const milestoneRows = await db
    .select()
    .from(milestones)
    .where(eq(milestones.escrowId, row.id))
    .orderBy(asc(milestones.index));

  return toStoredEscrow(row, milestoneRows);
}

export async function listOwnedEscrows(
  userId: string,
  limit = 20,
): Promise<StoredEscrow[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(escrows)
    .where(eq(escrows.userId, userId))
    .orderBy(desc(escrows.createdAt))
    .limit(limit);
  if (rows.length === 0) return [];

  const milestoneRows = await db
    .select()
    .from(milestones)
    .where(
      inArray(
        milestones.escrowId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(asc(milestones.index));

  const byEscrow = new Map<string, MilestoneRow[]>();
  for (const milestone of milestoneRows) {
    const list = byEscrow.get(milestone.escrowId) ?? [];
    list.push(milestone);
    byEscrow.set(milestone.escrowId, list);
  }

  return rows.map((row) => toStoredEscrow(row, byEscrow.get(row.id) ?? []));
}

export async function markMilestoneReleased(
  escrowId: string,
  milestoneIndex: number,
): Promise<void> {
  const db = getDb();

  await db.transaction(async (tx) => {
    await tx
      .update(milestones)
      .set({ status: "released", updatedAt: new Date() })
      .where(
        and(
          eq(milestones.escrowId, escrowId),
          eq(milestones.index, milestoneIndex),
        ),
      );

    const rows = await tx
      .select({ status: milestones.status })
      .from(milestones)
      .where(eq(milestones.escrowId, escrowId));

    if (rows.length === 0) return;

    const released = rows.filter((row) => row.status === "released").length;
    const status =
      released === 0
        ? "funded"
        : released === rows.length
          ? "released"
          : "partially_released";

    await tx
      .update(escrows)
      .set({ status, updatedAt: new Date() })
      .where(eq(escrows.id, escrowId));
  });
}
