import { type User, type InsertUser, type XeroToken, type InsertXeroToken, users, xeroTokens } from "@shared/schema";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "./db";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  saveXeroToken(token: InsertXeroToken): Promise<XeroToken>;
  getXeroToken(): Promise<XeroToken | undefined>;
  clearXeroTokens(): Promise<void>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private xeroToken: XeroToken | undefined;

  constructor() {
    this.users = new Map();
    this.xeroToken = undefined;
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async saveXeroToken(token: InsertXeroToken): Promise<XeroToken> {
    const savedToken: XeroToken = {
      id: 1,
      accessToken: token.accessToken ?? null,
      refreshToken: token.refreshToken ?? null,
      expiresAt: token.expiresAt ?? null,
    };
    this.xeroToken = savedToken;
    return savedToken;
  }

  async getXeroToken(): Promise<XeroToken | undefined> {
    return this.xeroToken;
  }

  async clearXeroTokens(): Promise<void> {
    this.xeroToken = undefined;
  }
}

export class DbStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username)).limit(1);
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  async saveXeroToken(token: InsertXeroToken): Promise<XeroToken> {
    await db.delete(xeroTokens);
    const result = await db.insert(xeroTokens).values(token).returning();
    return result[0];
  }

  async getXeroToken(): Promise<XeroToken | undefined> {
    const result = await db.select().from(xeroTokens).limit(1);
    return result[0];
  }

  async clearXeroTokens(): Promise<void> {
    await db.delete(xeroTokens);
  }
}

export const storage = new DbStorage();
