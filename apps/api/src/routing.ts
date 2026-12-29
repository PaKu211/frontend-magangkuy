import type { PersonalBindings } from "./public-accounts";
import { domain, gmail } from "./student-mail";

export class RoutingError extends Error {}
export type RoutingEnv = {
  ROUTING_API_TOKEN?: string;
  ROUTING_ACCOUNT_ID?: string;
  ROUTING_ZONE_ID?: string;
};
export const automated = (env: RoutingEnv) =>
  !!(env.ROUTING_API_TOKEN && env.ROUTING_ACCOUNT_ID && env.ROUTING_ZONE_ID);
type Entry = {
  email?: string;
  verified?: string | null;
  enabled?: boolean;
  actions?: { type: string; value?: string[] }[];
  matchers?: { type: string; field?: string; value?: string }[];
};
export async function provision(env: RoutingEnv, local: string, target: string) {
  if (!/^mk-[a-f0-9]{16}$/.test(local) || gmail(target) !== target)
    throw Error("Invalid destination");
  if (!automated(env)) return "admin";
  const addresses = `accounts/${env.ROUTING_ACCOUNT_ID}/email/routing/addresses`;
  const rules = `zones/${env.ROUTING_ZONE_ID}/email/routing/rules`;
  const address = local + "@" + domain;
  const signal = AbortSignal.timeout(7800);
  async function api(path: string, body?: object) {
    const r = await fetch("https://api.cloudflare.com/client/v4/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + env.ROUTING_API_TOKEN?.trim().replace(/^Bearer\s+/i, ""),
        "Content-Type": "application/json",
        "User-Agent": "Magangkuy/1.0 (https://magangkuy.xyz)",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      redirect: "manual",
      signal,
    });
    if (!r.ok) {
      const error = (await r.json().catch(() => null)) as { errors?: { code?: unknown }[] } | null;
      const code = error?.errors?.[0]?.code;
      const resource = path.startsWith("accounts/") ? "DESTINATION" : "RULE";
      throw new RoutingError(
        `${resource}_${body ? "WRITE" : "READ"}_${r.status}_${typeof code === "number" ? code : 0}`,
      );
    }
    const data = (await r.json()) as {
      success: boolean;
      result: unknown;
      result_info?: { total_pages: number };
    };
    if (!data.success) throw Error("Routing unavailable");
    return data;
  }
  async function find(path: string, match: (row: Entry) => boolean) {
    for (let page = 1; page <= 16; page++) {
      const data = await api(path + "?per_page=50&page=" + page);
      if (!Array.isArray(data.result)) throw Error("Invalid response");
      const row = data.result.find(match) as Entry | undefined;
      if (row) return row;
      if (data.result.length < 50 || page >= (data.result_info?.total_pages ?? Infinity)) return;
    }
    throw Error("Routing pagination limit");
  }
  const destination = await find(addresses, (row) => row.email?.toLowerCase() === target);
  if (!destination) {
    await api(addresses, { email: target });
    return "cloudflare";
  }
  if (!destination.verified) return "cloudflare";
  const matches = (row: Entry) =>
    !!row.matchers?.some(
      (m) => m.type === "literal" && m.field === "to" && m.value?.toLowerCase() === address,
    );
  const expected = {
    name: "Magangkuy " + local,
    enabled: true,
    matchers: [{ type: "literal", field: "to", value: address }],
    actions: [{ type: "worker", value: ["magangkuy-student-mail"] }],
  };
  const rule = (await find(rules, matches)) ?? ((await api(rules, expected)).result as Entry);
  if (
    !rule?.enabled ||
    !matches(rule) ||
    rule.actions?.length !== 1 ||
    rule.actions[0]?.type !== "worker" ||
    rule.actions[0].value?.length !== 1 ||
    rule.actions[0].value[0] !== "magangkuy-student-mail"
  )
    throw new RoutingError("RULE_CONFLICT");
  return "active";
}

export type AliasRow = {
  local: string;
  gmail: string | null;
  confirmed: number | null;
  active: number;
  login: string | null;
  pending: number;
  last_check: number;
};
export async function aliasInfo(env: PersonalBindings, owner: string, now: number) {
  return env.PERSONAL_DB?.prepare(`SELECT local,gmail,confirmed,active,last_check,
 (SELECT email FROM passwords JOIN verified_email USING(owner) WHERE owner=a.owner) AS login,
 EXISTS(SELECT 1 FROM alias_challenge WHERE owner=a.owner AND issued>? AND tries<5) AS pending
 FROM student_alias a WHERE owner=?`)
    .bind(now - 600, owner)
    .first<AliasRow>();
}
