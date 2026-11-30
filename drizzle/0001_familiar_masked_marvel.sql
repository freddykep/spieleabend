DROP INDEX "submissions_active_uq";--> statement-breakpoint
CREATE INDEX "submissions_participant_game_idx" ON "submissions" USING btree ("participant_id","game_id");