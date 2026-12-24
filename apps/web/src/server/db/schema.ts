import { sql } from "drizzle-orm";
import { bigint, boolean, customType, integer, jsonb, pgTable, point, primaryKey, real, text, timestamp, uuid, vector } from "drizzle-orm/pg-core";
import type { CityEvent, Status } from "@kad/shared";

/** Typed view of the tables. The SQL files in ./migrations are the source of truth. */
const at = (name: string) => timestamp(name, { withTimezone: true });
const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

export const user = pgTable("user", { id: text("id").primaryKey(), name: text("name").notNull(), email: text("email").notNull(), emailVerified: boolean("email_verified").notNull().default(false), image: text("image"), blocked: boolean("blocked").notNull().default(false), createdAt: at("created_at").notNull().defaultNow(), updatedAt: at("updated_at").notNull().defaultNow() });
export const session = pgTable("session", { id: text("id").primaryKey(), expiresAt: at("expires_at").notNull(), token: text("token").notNull(), createdAt: at("created_at").notNull().defaultNow(), updatedAt: at("updated_at").notNull().defaultNow(), ipAddress: text("ip_address"), userAgent: text("user_agent"), userId: text("user_id").notNull() });
export const account = pgTable("account", { id: text("id").primaryKey(), accountId: text("account_id").notNull(), providerId: text("provider_id").notNull(), userId: text("user_id").notNull(), accessToken: text("access_token"), refreshToken: text("refresh_token"), idToken: text("id_token"), accessTokenExpiresAt: at("access_token_expires_at"), refreshTokenExpiresAt: at("refresh_token_expires_at"), scope: text("scope"), password: text("password"), createdAt: at("created_at").notNull().defaultNow(), updatedAt: at("updated_at").notNull().defaultNow() });
export const verification = pgTable("verification", { id: text("id").primaryKey(), identifier: text("identifier").notNull(), value: text("value").notNull(), expiresAt: at("expires_at").notNull(), createdAt: at("created_at").notNull().defaultNow(), updatedAt: at("updated_at").notNull().defaultNow() });
export const rateLimit = pgTable("auth_rate_limit", { id: text("id").primaryKey(), key: text("key").notNull(), count: integer("count").notNull(), lastRequest: bigint("last_request", { mode: "number" }).notNull() });
export const requestLimit = pgTable("rate_limit", { key: text("key").primaryKey(), windowStart: at("window_start").notNull(), count: integer("count").notNull() });

export const district = pgTable("district", { id: text("id").primaryKey(), seq: integer("seq").notNull().default(0) });
export const anchor = pgTable("anchor", { id: text("id").primaryKey(), districtId: text("district_id").notNull(), spot: text("spot").notNull(), pos: point("pos", { mode: "xy" }).notNull(), y: real("y").notNull() });
export const media = pgTable("media", { id: uuid("id").primaryKey(), userId: text("user_id").notNull(), kind: text("kind").$type<"photo" | "sound">().notNull(), status: text("status").$type<"waiting" | "uploaded" | "ready" | "failed">().notNull().default("waiting"), bytes: integer("bytes").notNull(), mime: text("mime").notNull(), width: integer("width"), height: integer("height"), seconds: real("seconds"), peaks: jsonb("peaks").$type<number[]>(), published: boolean("published").notNull().default(false), createdAt: at("created_at").notNull().defaultNow() });
export const fileTrash = pgTable("file_trash", { mediaId: uuid("media_id").primaryKey(), createdAt: at("created_at").notNull().defaultNow() });
export type Check = { name: string; note: string };
export const memory = pgTable("memory", {
  id: text("id").primaryKey(), districtId: text("district_id").notNull(), anchorId: text("anchor_id").notNull(), userId: text("user_id"), mediaId: uuid("media_id"),
  sample: boolean("sample").notNull().default(false), featured: boolean("featured").notNull().default(false), status: text("status").$type<Status>().notNull(), reason: text("reason"),
  title: text("title").notNull(), body: text("body").notNull(), place: text("place").notNull(), year: integer("year"), feeling: text("feeling"), language: text("language").$type<"en" | "bn">().notNull(), displayName: text("display_name"),
  checks: jsonb("checks").$type<Check[]>().notNull().default(sql`'[]'`), searchWords: tsvector("search_words"), searchText: text("search_text").notNull().default(""), embedding: vector("embedding", { dimensions: 1024 }),
  createdAt: at("created_at").notNull().defaultNow(), updatedAt: at("updated_at").notNull().defaultNow(), liveAt: at("live_at"),
});
export const thread = pgTable("thread", { id: text("id").primaryKey(), titleEn: text("title_en").notNull(), titleBn: text("title_bn").notNull(), createdAt: at("created_at").notNull().defaultNow() });
export const threadMemory = pgTable("thread_memory", { threadId: text("thread_id").notNull(), memoryId: text("memory_id").notNull(), position: integer("position").notNull() }, (t) => [primaryKey({ columns: [t.threadId, t.memoryId] })]);
export const report = pgTable("report", { id: text("id").primaryKey(), memoryId: text("memory_id").notNull(), reason: text("reason").notNull(), detail: text("detail").notNull().default(""), reporter: text("reporter").notNull(), status: text("status").$type<"open" | "closed">().notNull().default("open"), createdAt: at("created_at").notNull().defaultNow() });
export const moderationEvent = pgTable("moderation_event", { id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(), actor: text("actor").notNull(), action: text("action").notNull(), target: text("target").notNull(), detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}), createdAt: at("created_at").notNull().defaultNow() });
export const outbox = pgTable("outbox", { id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(), districtId: text("district_id").notNull(), seq: integer("seq").notNull(), payload: jsonb("payload").$type<CityEvent>().notNull(), attempts: integer("attempts").notNull().default(0), nextAt: at("next_at").notNull().defaultNow(), sentAt: at("sent_at"), createdAt: at("created_at").notNull().defaultNow() });
export const pipelineStep = pgTable("pipeline_step", { memoryId: text("memory_id").notNull(), step: text("step").notNull(), status: text("status").$type<"running" | "done" | "failed" | "gave_up">().notNull(), attempts: integer("attempts").notNull().default(0), error: text("error"), updatedAt: at("updated_at").notNull().defaultNow() }, (t) => [primaryKey({ columns: [t.memoryId, t.step] })]);
