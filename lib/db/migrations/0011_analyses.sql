CREATE TABLE "analyses" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"status" text NOT NULL,
	"lens" text NOT NULL,
	"cluster_slug" text NOT NULL,
	"title" text NOT NULL,
	"takeaways" jsonb NOT NULL,
	"body_md" text NOT NULL,
	"sources" jsonb NOT NULL,
	"market_keys" jsonb NOT NULL,
	"issues" jsonb NOT NULL,
	"conflicts" jsonb NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "analyses_slug_uq" ON "analyses" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "analyses_status_created_idx" ON "analyses" USING btree ("status","created_at" DESC NULLS LAST);