import { type ProfileInput, profileResponse } from "@mk/contracts";
import postgres from "postgres";
import type { Identity } from "./session";
export type Mutation = {
  input: { [K in keyof ProfileInput]?: ProfileInput[K] | undefined };
  version: number;
};
export async function profile(url: string, identity: Identity, change?: Mutation) {
  const sql = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 5,
    ssl: "verify-full",
    fetch_types: false,
  });
  try {
    return await sql.begin(async (tx) => {
      const [entry] =
        await tx`select mk.resolve_identity(${identity.issuer},${identity.subject}) as id`;
      if (!entry) throw Error("mapping failed");
      const id = entry.id as string;
      await tx`select set_config('app.user_id',${id}::text,true)`;
      let conflict = false;
      if (change) {
        const result =
          await tx`update mk.users set display_name=coalesce(${change.input.displayName ?? null},display_name),
 timezone=coalesce(${change.input.timezone ?? null},timezone) where id=${id} and version=${change.version} returning id`;
        conflict = !result.length;
      }
      const [user] =
        await tx`select id,display_name as "displayName",timezone,version from mk.users where id=${id}`;
      // RLS also hides suspended accounts from UPDATE, even with a valid version.
      if (!user) return "denied" as const;
      if (conflict) return "conflict" as const;
      const memberships =
        await tx`select m.org_id as "orgId",m.role from mk.memberships m join mk.organizations o on o.id=m.org_id where m.user_id=${id}`;
      return profileResponse.parse({
        data: { id: user.id, displayName: user.displayName, timezone: user.timezone, memberships },
        version: user.version,
      });
    });
  } finally {
    await sql.end({ timeout: 1 });
  }
}
