// Only a public identifier may cross the sign-in boundary.
export function listingId(value?: string | null) {
  return value && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value) ? value : undefined;
}

export function listingRoute(path: "/masuk" | "/daftar" | "/ruang-kerja", id?: string | null) {
  return listingId(id) ? `${path}?lowongan=${id}` : path;
}

export function catalogLink(value?: string | null) {
  const id = listingId(value);
  const path = id ? `/lowongan/${id}` : "/jelajah";
  if (import.meta.env.MODE !== "account") return path;
  const origin = new URL(
    import.meta.env.VITE_CATALOG_ORIGIN || "https://magangkuy-staging.mlar.workers.dev",
  );
  if (origin.protocol !== "https:" || origin.username || origin.password)
    throw Error("Invalid catalog origin");
  return origin.origin + path;
}
