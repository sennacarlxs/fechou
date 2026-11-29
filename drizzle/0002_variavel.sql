ALTER TABLE "recurring_items" ADD COLUMN "variable" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "estimated" boolean DEFAULT false NOT NULL;
