export function postOverlayUrl(location: { pathname: string; search: string; hash: string }, id?: number, editing = false) {
  const params = new URLSearchParams(location.search);
  params.delete("viewPost");
  params.delete("editPost");
  if (id !== undefined) {
    params.set("viewPost", String(id));
    if (editing) params.set("editPost", "1");
  }
  return location.pathname + (params.size ? `?${params}` : "") + location.hash;
}
