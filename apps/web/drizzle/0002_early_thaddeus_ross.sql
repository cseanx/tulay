CREATE TABLE "step_up_grants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"action" text NOT NULL,
	"params_hash" text NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "step_up_grants" ADD CONSTRAINT "step_up_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "step_up_grants_token_hash_idx" ON "step_up_grants" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "step_up_grants_user_idx" ON "step_up_grants" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "step_up_grants_expires_idx" ON "step_up_grants" USING btree ("expires_at");