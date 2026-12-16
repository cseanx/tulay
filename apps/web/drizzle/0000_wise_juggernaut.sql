CREATE TABLE "escrow_receipts" (
	"escrow_id" text PRIMARY KEY NOT NULL,
	"tx_hash" text NOT NULL,
	"explorer_url" text,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "released_tranches" (
	"escrow_id" text NOT NULL,
	"milestone_index" integer NOT NULL,
	"contract_id" text NOT NULL,
	"amount_usdc" numeric(20, 7) NOT NULL,
	"released_at" timestamp with time zone NOT NULL,
	"tx_hash" text,
	"explorer_url" text,
	"fystack_settlement_id" text,
	"custody_status" text NOT NULL,
	"treasury_usdc" numeric(20, 7),
	"cashout_pending_started_at" timestamp with time zone,
	"cashout_order_id" text,
	"cashout_tx_hash" text,
	"cashout_local_amount" text,
	"cashout_local_currency" text,
	"cashout_corridor" text,
	"cashout_settled_at" timestamp with time zone,
	CONSTRAINT "released_tranches_escrow_id_milestone_index_pk" PRIMARY KEY("escrow_id","milestone_index")
);
--> statement-breakpoint
CREATE INDEX "released_tranches_escrow_idx" ON "released_tranches" USING btree ("escrow_id");