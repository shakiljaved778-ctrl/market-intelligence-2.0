CREATE TABLE "entities" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"ticker" text
);
--> statement-breakpoint
CREATE TABLE "story_entities" (
	"story_slug" text NOT NULL,
	"entity_slug" text NOT NULL,
	"title" text NOT NULL,
	"event_time" timestamp with time zone NOT NULL,
	CONSTRAINT "story_entities_story_slug_entity_slug_pk" PRIMARY KEY("story_slug","entity_slug")
);
--> statement-breakpoint
CREATE INDEX "story_entities_entity_time_idx" ON "story_entities" USING btree ("entity_slug","event_time");