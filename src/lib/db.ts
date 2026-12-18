import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "@/lib/schema";

export class DatabaseConfigurationError extends Error {
  constructor() {
    super("PostgreSQL connection is not configured.");
    this.name = "DatabaseConfigurationError";
  }
}

const globalForDatabase = globalThis as typeof globalThis & {
  __eprPostgres?: ReturnType<typeof postgres>;
  __eprHyperdriveConnectionString?: string;
};

async function getConnectionString() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (globalForDatabase.__eprHyperdriveConnectionString) {
    return globalForDatabase.__eprHyperdriveConnectionString;
  }

  const { env } = await getCloudflareContext({ async: true });
  const hyperdrive = (
    env as typeof env & {
      HYPERDRIVE?: { connectionString: string };
    }
  ).HYPERDRIVE;
  if (!hyperdrive?.connectionString) {
    throw new DatabaseConfigurationError();
  }

  globalForDatabase.__eprHyperdriveConnectionString =
    hyperdrive.connectionString;
  return hyperdrive.connectionString;
}

export async function hasDatabaseConnectionConfigured() {
  try {
    await getConnectionString();
    return true;
  } catch {
    return false;
  }
}

export async function getDb() {
  const connectionString = await getConnectionString();
  globalForDatabase.__eprPostgres ??= postgres(connectionString, {
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
    ...(process.env.DATABASE_SSL === "true" ? { ssl: "require" as const } : {}),
  });

  return drizzle(globalForDatabase.__eprPostgres, { schema });
}
