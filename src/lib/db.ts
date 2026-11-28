import "server-only";
import postgres from "postgres";

declare global {
  var __cfSql: postgres.Sql | undefined;
}

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured on the server.");
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  return postgres(url, {
    // Supabase's transaction pooler (port 6543) does not support prepared statements.
    prepare: false,
    // Parallel queries each need their own connection: queuing several onto one connection
    // (pipelining) hangs behind Supabase's transaction pooler. The pooler handles many clients cheaply.
    max: 6,
    idle_timeout: 20,
    connect_timeout: 15,
    ssl: isLocal ? false : "require",
    // Return DATE / TIMESTAMPTZ as strings so values serialize identically to the UI and to MCP.
    types: {
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
      tstz: { to: 1184, from: [1184], serialize: (x: string) => x, parse: (x: string) => new Date(x).toISOString() },
    },
  });
}

export function sql(): postgres.Sql {
  if (!globalThis.__cfSql) globalThis.__cfSql = createClient();
  return globalThis.__cfSql;
}
