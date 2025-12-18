import { pgTable, text, serial, integer, boolean, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export * from "./models/auth";

export const repls = pgTable("repls", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(), // References auth user id
  title: text("title").notNull(),
  language: text("language").notNull(), // nodejs, go, java, cpp, python
  createdAt: timestamp("created_at").defaultNow(),
});

export const files = pgTable("files", {
  id: serial("id").primaryKey(),
  replId: integer("repl_id").notNull(),
  name: text("name").notNull(),
  content: text("content").notNull(),
});

export const insertReplSchema = createInsertSchema(repls).omit({ id: true, createdAt: true });
export const insertFileSchema = createInsertSchema(files).omit({ id: true });

export type Repl = typeof repls.$inferSelect;
export type InsertRepl = z.infer<typeof insertReplSchema>;
export type File = typeof files.$inferSelect;
export type InsertFile = z.infer<typeof insertFileSchema>;

export const LANGUAGES = ["nodejs", "go", "java", "cpp", "python"] as const;
