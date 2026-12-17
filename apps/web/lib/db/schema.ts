import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestampColumn = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" });

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    smartAccountId: text("smart_account_id").notNull(),
    displayName: text("display_name").notNull(),
    username: text("username"),
    email: text("email"),
    createdAt: timestampColumn("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("users_smart_account_id_idx").on(table.smartAccountId),
    uniqueIndex("users_username_idx").on(table.username),
    uniqueIndex("users_email_idx").on(table.email),
  ],
);

export const webauthnCredentials = pgTable(
  "webauthn_credentials",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    credentialId: text("credential_id").notNull(),
    /** Base64url COSE public key used for WebAuthn assertion verification. */
    publicKey: text("public_key").notNull(),
    /** Base64url 65-byte uncompressed P-256 key used on the smart account. */
    secp256r1PublicKey: text("secp256r1_public_key").notNull(),
    counter: integer("counter").notNull().default(0),
    transports: jsonb("transports").$type<string[]>(),
    deviceType: text("device_type"),
    backedUp: boolean("backed_up").notNull().default(false),
    createdAt: timestampColumn("created_at").notNull().defaultNow(),
    lastUsedAt: timestampColumn("last_used_at"),
  },
  (table) => [
    uniqueIndex("webauthn_credentials_credential_id_idx").on(table.credentialId),
    index("webauthn_credentials_user_idx").on(table.userId),
  ],
);

export const authChallenges = pgTable(
  "auth_challenges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    challengeHash: text("challenge_hash").notNull(),
    type: text("type").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    payload: jsonb("payload").$type<Record<string, unknown>>(),
    expiresAt: timestampColumn("expires_at").notNull(),
    consumedAt: timestampColumn("consumed_at"),
    createdAt: timestampColumn("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("auth_challenges_hash_idx").on(table.challengeHash),
    index("auth_challenges_expires_idx").on(table.expiresAt),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestampColumn("expires_at").notNull(),
    createdAt: timestampColumn("created_at").notNull().defaultNow(),
    lastSeenAt: timestampColumn("last_seen_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_idx").on(table.tokenHash),
    index("sessions_user_idx").on(table.userId),
  ],
);

export const authRateLimits = pgTable("auth_rate_limits", {
  key: text("key").primaryKey(),
  windowStart: timestampColumn("window_start").notNull(),
  count: integer("count").notNull().default(0),
});

export const escrows = pgTable(
  "escrows",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    engagementId: text("engagement_id").notNull(),
    contractId: text("contract_id").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    corridor: text("corridor").notNull().default("PH"),
    sender: text("sender").notNull(),
    recipient: text("recipient").notNull(),
    approver: text("approver").notNull(),
    totalUsdc: numeric("total_usdc", { precision: 20, scale: 7 }).notNull(),
    status: text("status").notNull().default("awaiting_signature"),
    deployTxHash: text("deploy_tx_hash"),
    fundTxHash: text("fund_tx_hash"),
    createdAt: timestampColumn("created_at").notNull().defaultNow(),
    updatedAt: timestampColumn("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("escrows_engagement_id_idx").on(table.engagementId),
    uniqueIndex("escrows_contract_id_idx").on(table.contractId),
    index("escrows_user_idx").on(table.userId),
  ],
);

export const milestones = pgTable(
  "milestones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    escrowId: uuid("escrow_id")
      .notNull()
      .references(() => escrows.id, { onDelete: "cascade" }),
    index: integer("index").notNull(),
    description: text("description").notNull(),
    amountUsdc: numeric("amount_usdc", { precision: 20, scale: 7 }).notNull(),
    status: text("status").notNull().default("pending"),
    receiver: text("receiver").notNull(),
    updatedAt: timestampColumn("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("milestones_escrow_index_idx").on(table.escrowId, table.index),
  ],
);

export const escrowReceipts = pgTable("escrow_receipts", {
  escrowId: text("escrow_id").primaryKey(),
  txHash: text("tx_hash").notNull(),
  explorerUrl: text("explorer_url"),
  recordedAt: timestampColumn("recorded_at").notNull().defaultNow(),
});

export const releasedTranches = pgTable(
  "released_tranches",
  {
    escrowId: text("escrow_id")
      .notNull()
      .references(() => escrows.engagementId, { onDelete: "cascade" }),
    milestoneIndex: integer("milestone_index").notNull(),
    contractId: text("contract_id").notNull(),
    amountUsdc: numeric("amount_usdc", { precision: 20, scale: 7 }).notNull(),
    releasedAt: timestampColumn("released_at").notNull(),
    txHash: text("tx_hash"),
    explorerUrl: text("explorer_url"),
    fystackSettlementId: text("fystack_settlement_id"),
    custodyStatus: text("custody_status").notNull(),
    treasuryUsdc: numeric("treasury_usdc", { precision: 20, scale: 7 }),
    cashoutPendingStartedAt: timestampColumn("cashout_pending_started_at"),
    cashoutOrderId: text("cashout_order_id"),
    cashoutTxHash: text("cashout_tx_hash"),
    cashoutLocalAmount: text("cashout_local_amount"),
    cashoutLocalCurrency: text("cashout_local_currency"),
    cashoutCorridor: text("cashout_corridor"),
    cashoutSettledAt: timestampColumn("cashout_settled_at"),
  },
  (table) => [
    primaryKey({ columns: [table.escrowId, table.milestoneIndex] }),
    index("released_tranches_escrow_idx").on(table.escrowId),
  ],
);

export const cashouts = pgTable(
  "cashouts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    escrowId: text("escrow_id")
      .notNull()
      .references(() => escrows.engagementId, { onDelete: "cascade" }),
    milestoneIndex: integer("milestone_index").notNull(),
    orderId: text("order_id").notNull(),
    quoteId: text("quote_id"),
    localAmount: text("local_amount").notNull(),
    localCurrency: text("local_currency").notNull(),
    fxRate: text("fx_rate").notNull(),
    settlementUsdc: numeric("settlement_usdc", {
      precision: 20,
      scale: 7,
    }).notNull(),
    gaianTxHash: text("gaian_tx_hash"),
    status: text("status").notNull().default("completed"),
    createdAt: timestampColumn("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("cashouts_order_id_idx").on(table.orderId),
    uniqueIndex("cashouts_tranche_idx").on(table.escrowId, table.milestoneIndex),
  ],
);

export const operationLocks = pgTable("operation_locks", {
  key: text("key").primaryKey(),
  token: text("token").notNull(),
  expiresAt: timestampColumn("expires_at").notNull(),
  createdAt: timestampColumn("created_at").notNull().defaultNow(),
});

export const stepUpGrants = pgTable(
  "step_up_grants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    paramsHash: text("params_hash").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestampColumn("expires_at").notNull(),
    consumedAt: timestampColumn("consumed_at"),
    createdAt: timestampColumn("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("step_up_grants_token_hash_idx").on(table.tokenHash),
    index("step_up_grants_user_idx").on(table.userId),
    index("step_up_grants_expires_idx").on(table.expiresAt),
  ],
);
