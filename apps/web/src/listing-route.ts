// Rebuild the local route instead of forwarding search parameters or fragments.
export function listingRoute(path: "/masuk" | "/ruang-kerja", id?: string | null) {
  return id && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)
    ? `${path}?lowongan=${id}`
    : path;
}
