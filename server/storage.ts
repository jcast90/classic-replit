import { db } from "./db";
import {
  users, repls, files,
  type User, type InsertUser,
  type Repl, type InsertRepl,
  type File, type InsertFile
} from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { authStorage } from "./replit_integrations/auth/storage"; // Import auth storage

export interface IStorage {
  // Auth methods (required by auth integration)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: InsertUser): Promise<User>;

  // Repl methods
  createRepl(repl: InsertRepl): Promise<Repl>;
  getRepls(userId: string): Promise<Repl[]>;
  getRepl(id: number): Promise<Repl | undefined>;
  
  // File methods
  createFile(file: InsertFile): Promise<File>;
  getFiles(replId: number): Promise<File[]>;
  updateFile(id: number, content: string): Promise<File>;
  getFile(id: number): Promise<File | undefined>;
}

export class DatabaseStorage implements IStorage {
  // Delegate auth methods to auth storage
  async getUser(id: string): Promise<User | undefined> {
    return authStorage.getUser(id);
  }

  async upsertUser(user: InsertUser): Promise<User> {
    return authStorage.upsertUser(user);
  }

  async createRepl(insertRepl: InsertRepl): Promise<Repl> {
    const [repl] = await db.insert(repls).values(insertRepl).returning();
    // Create a default file based on language
    const defaultFiles: Record<string, { name: string, content: string }> = {
      nodejs: { name: "index.js", content: "console.log('Hello from Node.js!');" },
      python: { name: "main.py", content: "print('Hello from Python!')" },
      go: { name: "main.go", content: "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tfmt.Println(\"Hello from Go!\")\n}" },
      java: { name: "Main.java", content: "public class Main {\n\tpublic static void main(String[] args) {\n\t\tSystem.out.println(\"Hello from Java!\");\n\t}\n}" },
      cpp: { name: "main.cpp", content: "#include <iostream>\n\nint main() {\n\tstd::cout << \"Hello from C++!\" << std::endl;\n\treturn 0;\n}" },
    };

    const defaultFile = defaultFiles[insertRepl.language] || { name: "file.txt", content: "" };
    await this.createFile({ ...defaultFile, replId: repl.id });

    return repl;
  }

  async getRepls(userId: string): Promise<Repl[]> {
    return db.select().from(repls).where(eq(repls.userId, userId)).orderBy(desc(repls.createdAt));
  }

  async getRepl(id: number): Promise<Repl | undefined> {
    const [repl] = await db.select().from(repls).where(eq(repls.id, id));
    return repl;
  }

  async createFile(insertFile: InsertFile): Promise<File> {
    const [file] = await db.insert(files).values(insertFile).returning();
    return file;
  }

  async getFiles(replId: number): Promise<File[]> {
    return db.select().from(files).where(eq(files.replId, replId));
  }

  async updateFile(id: number, content: string): Promise<File> {
    const [file] = await db.update(files).set({ content }).where(eq(files.id, id)).returning();
    return file;
  }

  async getFile(id: number): Promise<File | undefined> {
    const [file] = await db.select().from(files).where(eq(files.id, id));
    return file;
  }
}

export const storage = new DatabaseStorage();
