import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const placementEnum = pgEnum("placement", ["first", "second", "third", "other", "loss"]);
export const statusEnum = pgEnum("submission_status", ["pending", "confirmed", "rejected"]);

/** Einzelne Teilnehmer. Es gibt bewusst keine Teams. */
export const participants = pgTable(
  "participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull(),
    // Kleingeschrieben für die Eindeutigkeit (Michael == michael)
    usernameLower: text("username_lower").notNull(),
    passwordHash: text("password_hash").notNull(),
    blocked: boolean("blocked").notNull().default(false),
    // Wird bei Passwortänderung erhöht und macht alte Sessions ungültig
    sessionVersion: integer("session_version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("participants_username_lower_uq").on(t.usernameLower)],
);

/** Spiele inkl. individueller Punktevergabe. NULL = Platzierung wird nicht angeboten. */
export const games = pgTable("games", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  icon: text("icon"),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  pointsFirst: integer("points_first"),
  pointsSecond: integer("points_second"),
  pointsThird: integer("points_third"),
  pointsOther: integer("points_other"),
  pointsLoss: integer("points_loss"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    gameId: uuid("game_id")
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    placement: placementEnum("placement").notNull(),
    status: statusEnum("status").notNull().default("pending"),
    // Punkte-Snapshot, nur bei bestätigten Ergebnissen gesetzt (serverseitig berechnet)
    points: integer("points"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => [
    // Pro Teilnehmer und Spiel nur ein nicht abgelehntes Ergebnis
    uniqueIndex("submissions_active_uq")
      .on(t.participantId, t.gameId)
      .where(sql`${t.status} <> 'rejected'`),
    index("submissions_status_idx").on(t.status),
  ],
);

/** Änderungsprotokoll für Ergebnisse. */
export const submissionLog = pgTable("submission_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  submissionId: uuid("submission_id").notNull(),
  action: text("action").notNull(),
  actor: text("actor").notNull(), // "participant:<id>" | "admin"
  before: jsonb("before"),
  after: jsonb("after"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const resetCodes = pgTable("reset_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  participantId: uuid("participant_id")
    .notNull()
    .references(() => participants.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Key/Value-Konfiguration: published, ceremony */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
});

export type Participant = typeof participants.$inferSelect;
export type Game = typeof games.$inferSelect;
export type Submission = typeof submissions.$inferSelect;
export type Placement = (typeof placementEnum.enumValues)[number];
export type SubmissionStatus = (typeof statusEnum.enumValues)[number];
