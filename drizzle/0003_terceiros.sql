ALTER TABLE "payment_methods" ADD COLUMN "third_party" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "payment_methods" SET "third_party" = true WHERE lower("name") IN ('empréstimo', 'emprestimo');
