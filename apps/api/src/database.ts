import postgres from "postgres";

export type HyperdriveBinding = {
  connectionString: string;
  host: string;
  connect(): unknown;
};
export type DatabaseTarget = string | HyperdriveBinding;

export function connectDatabase(target: DatabaseTarget) {
  const direct = typeof target === "string";
  const url = direct ? target : target.connectionString;
  // Only a Worker binding owns the TLS hop to PostgreSQL. Never infer this from a URL alone.
  if (
    !direct &&
    (typeof target.connect !== "function" ||
      (!target.host.endsWith(".hyperdrive.local") &&
        !/^[a-f0-9]{32}\.workers\.alt$/.test(target.host)) ||
      new URL(url).hostname !== target.host)
  ) {
    throw Error("Invalid Hyperdrive binding");
  }
  const db = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    ssl: direct ? "verify-full" : false,
    fetch_types: false,
    onparameter: () => clearTimeout(deadline),
  });
  // A proxy closing before startup can restart the driver's per-attempt timeout indefinitely.
  const deadline = direct ? undefined : setTimeout(() => void db.end({ timeout: 0 }), 5000);
  return {
    db,
    close() {
      clearTimeout(deadline);
      return db.end({ timeout: 1 });
    },
  };
}
