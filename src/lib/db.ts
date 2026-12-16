import "server-only";
import { setDefaultResultOrder } from "node:dns";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "@/lib/schema";

export class DatabaseConfigurationError extends Error {
  constructor() {
    super("DATABASE_URL is not configured.");
    this.name = "DatabaseConfigurationError";
  }
}

const globalForDatabase = globalThis as typeof globalThis & {
  __eprPostgres?: ReturnType<typeof postgres>;
};

function getPostgresClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new DatabaseConfigurationError();
  }

  setDefaultResultOrder("ipv4first");
  globalForDatabase.__eprPostgres ??= postgres(connectionString, {
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    ssl: process.env.DATABASE_SSL === "true" ? "require" : false,
  });

  return globalForDatabase.__eprPostgres;
}

export function getDb() {
  return drizzle(getPostgresClient(), { schema });
}
