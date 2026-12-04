CREATE TABLE "corrections" (
	"id" serial PRIMARY KEY NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"headline" text NOT NULL,
	"note" text NOT NULL,
	"story_slug" text
);
--> statement-breakpoint
CREATE INDEX "corrections_issued_idx" ON "corrections" USING btree ("issued_at");