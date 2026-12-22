import postgres from "postgres";
export type Database = string | { connectionString: string };
// Hyperdrive authenticates the origin with verify-full on the binding. Its
// per-request connection string configures the Worker-side transport.
export function database(source: Database) {
  const options = { max: 1, connect_timeout: 5, fetch_types: false };
  return typeof source === "string"
    ? postgres(source, { ...options, prepare: false, ssl: "verify-full" })
    : postgres(source.connectionString, { ...options, prepare: true });
}
