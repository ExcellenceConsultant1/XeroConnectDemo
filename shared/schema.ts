import { sql } from "drizzle-orm";
import { pgTable, text, varchar, bigint, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const xeroTokens = pgTable("xero_tokens", {
  id: serial("id").primaryKey(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  expiresAt: bigint("expires_at", { mode: "number" }),
});

export const insertXeroTokenSchema = createInsertSchema(xeroTokens).omit({
  id: true,
});

export type InsertXeroToken = z.infer<typeof insertXeroTokenSchema>;
export type XeroToken = typeof xeroTokens.$inferSelect;
