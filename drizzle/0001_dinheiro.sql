CREATE TABLE "income_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"description" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"reference_month" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "investments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"description" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"reference_month" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "income_entries" ADD CONSTRAINT "income_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "investments" ADD CONSTRAINT "investments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "income_user_month_idx" ON "income_entries" USING btree ("user_id","reference_month");--> statement-breakpoint
CREATE INDEX "investments_user_month_idx" ON "investments" USING btree ("user_id","reference_month");--> statement-breakpoint
INSERT INTO "payment_methods" ("name") SELECT 'Pix' WHERE NOT EXISTS (SELECT 1 FROM "payment_methods" WHERE lower("name") = 'pix');--> statement-breakpoint
INSERT INTO "payment_methods" ("name") SELECT 'Débito' WHERE NOT EXISTS (SELECT 1 FROM "payment_methods" WHERE lower("name") in ('débito','debito'));
