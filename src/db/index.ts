import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

if (typeof window === "undefined") {
  neonConfig.webSocketConstructor = ws;
}

const globalForDb = globalThis as unknown as {
  __shifacarePool?: Pool;
  __shifacareDb?: ReturnType<typeof drizzle<typeof schema>>;
};

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Configure DATABASE_URL in .env or .env.local."
    );
  }
  return new Pool({ connectionString });
}

export function getPool(): Pool {
  if (!globalForDb.__shifacarePool) {
    globalForDb.__shifacarePool = createPool();
  }
  return globalForDb.__shifacarePool;
}

export function getDb() {
  if (!globalForDb.__shifacareDb) {
    globalForDb.__shifacareDb = drizzle(getPool(), { schema });
  }
  return globalForDb.__shifacareDb;
}

export const db = new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
