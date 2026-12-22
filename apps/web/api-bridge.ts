import { limit } from "@mk/contracts/documents";

export function requestLimit(url: string, method?: string) {
  const path = url.split("?")[0] ?? "";
  if (method === "PUT" && /^\/api\/v1\/document-uploads\/[^/]+$/.test(path)) return limit;
  if (path === "/api/v1/recruitment") return 32000;
  if (path === "/api/v1/imports/preview") return 50000;
  return /^\/api\/v1\/(partner\/|applications\/external$|applications\/[^/]+\/notes$|notes\/)/.test(
    path,
  )
    ? 32000
    : 4096;
}
export async function responseBytes(response: Response) {
  return Buffer.from(await response.arrayBuffer());
}
