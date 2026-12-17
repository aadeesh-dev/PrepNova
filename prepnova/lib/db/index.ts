import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const isBuildPhase = process.env.CI === "true" || process.env.NEXT_PHASE === "phase-production-build";

let connectionString: string;
if (!process.env.DATABASE_URL) {
  if (isBuildPhase) {
    connectionString = "postgresql://mock_user:mock_pass@localhost:5432/mock_db";
  } else {
    throw new Error(
      "CRITICAL: DATABASE_URL environment variable is not set. " +
      "Please configure your database connection before starting the application."
    );
  }
} else {
  connectionString = process.env.DATABASE_URL;
}

const globalForDb = globalThis as unknown as {
  prepnova_conn: postgres.Sql | undefined;
};

function getPostgresClient(): postgres.Sql {
  if (!globalForDb.prepnova_conn) {
    globalForDb.prepnova_conn = postgres(connectionString, {
      prepare: false,
      max: process.env.NODE_ENV === "production" ? 5 : 5,
      idle_timeout: 20,
      connect_timeout: 10,
      max_lifetime: 60 * 30,
      onnotice: () => {},
    });

    if (process.env.SKIP_ENV_VALIDATION !== "true" && !isBuildPhase) {
      globalForDb.prepnova_conn`SELECT 1 AS health_check`
        .catch((error) => {
          console.error("Database connection failed on startup:", error);
          globalForDb.prepnova_conn = undefined;
        });
    }
  }
  return globalForDb.prepnova_conn!;
}

const client = getPostgresClient();
export const db = drizzle(client, { schema });
