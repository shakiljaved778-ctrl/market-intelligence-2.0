ALTER TABLE "users" ADD COLUMN "plan_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "plan_source" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "billing_ref" text;