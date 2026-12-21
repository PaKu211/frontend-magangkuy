import type { CampusAction } from "@mk/contracts/campus";
import { Denied } from "@mk/contracts/partner";
import postgres from "postgres";
import type { Identity } from "./session";

export async function assignRecruiter(
  url: string,
  identity: Identity,
  campus: string,
  op: Extract<CampusAction, { type: "assignment" }>,
) {
  // Only the server's verifier can attest MFA. The default verifier does not yet do so.
  if (identity.mfa !== true) throw new Denied("Forbidden");
  if (
    ![campus, op.id, op.membershipId].every((id) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id),
    ) ||
    op.version > 2147483647
  )
    throw new Denied("Invalid", 422);
  const sql = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    ssl: "verify-full",
    fetch_types: false,
  });
  try {
    return await sql.begin(async (tx) => {
      const [user] =
        await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
      if (!user?.id) throw new Denied("Forbidden");
      await tx`select set_config('app.user_id',${user.id}::text,true),set_config('app.mfa','true',true)`;
      const [row] =
        await tx`select mk.set_recruiter(${campus},${op.id},${op.membershipId},${op.version},${op.grant},${op.reason}) as version`;
      if (!row) throw Error("Missing version");
      return { id: op.id, status: op.grant ? "granted" : "revoked", version: row.version };
    });
  } catch (e) {
    if (e instanceof postgres.PostgresError) {
      if (e.code === "42501") throw new Denied("Forbidden");
      if (e.code === "40001") throw new Denied("Stale", 412);
      if (e.code === "23514") throw new Denied("Conflict", 409);
    }
    throw e;
  } finally {
    await sql.end({ timeout: 1 });
  }
}
