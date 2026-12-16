import {
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const escrowReceipts = pgTable("escrow_receipts", {
  escrowId: text("escrow_id").primaryKey(),
  txHash: text("tx_hash").notNull(),
  explorerUrl: text("explorer_url"),
  recordedAt: timestamp("recorded_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
});

export const releasedTranches = pgTable(
  "released_tranches",
  {
    escrowId: text("escrow_id").notNull(),
    milestoneIndex: integer("milestone_index").notNull(),
    contractId: text("contract_id").notNull(),
    amountUsdc: numeric("amount_usdc", { precision: 20, scale: 7 }).notNull(),
    releasedAt: timestamp("released_at", { withTimezone: true, mode: "date" })
      .notNull(),
    txHash: text("tx_hash"),
    explorerUrl: text("explorer_url"),
    fystackSettlementId: text("fystack_settlement_id"),
    custodyStatus: text("custody_status").notNull(),
    treasuryUsdc: numeric("treasury_usdc", { precision: 20, scale: 7 }),
    cashoutPendingStartedAt: timestamp("cashout_pending_started_at", {
      withTimezone: true,
      mode: "date",
    }),
    cashoutOrderId: text("cashout_order_id"),
    cashoutTxHash: text("cashout_tx_hash"),
    cashoutLocalAmount: text("cashout_local_amount"),
    cashoutLocalCurrency: text("cashout_local_currency"),
    cashoutCorridor: text("cashout_corridor"),
    cashoutSettledAt: timestamp("cashout_settled_at", {
      withTimezone: true,
      mode: "date",
    }),
  },
  (table) => [
    primaryKey({ columns: [table.escrowId, table.milestoneIndex] }),
    index("released_tranches_escrow_idx").on(table.escrowId),
  ],
);
