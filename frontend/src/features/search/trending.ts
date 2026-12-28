function isInternalUrl(value: string) {
  const candidate = value.replace(/^\/+/, "");
  const urlLike = /^(?:[a-z][a-z\d+.-]*:\/\/|(?:localhost|\d{1,3}(?:\.\d{1,3}){3}|\[[\da-f:]+\]|[\w.-]+\.(?:local|localhost|test|internal))(?=[:/?#]|$))/i;
  if (!urlLike.test(candidate)) return false;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(candidate) ? candidate : `http://${candidate}`);
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    return /^(?:localhost|\[::1\]|\[::\])$|\.(?:local|localhost|test|internal)$/.test(host) ||
      /^(?:0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)\d/.test(host);
  } catch {
    return false;
  }
}

export function visibleTrendingSearches(terms: string[] = []) {
  const seen = new Set<string>();
  return terms.map(term => term.trim()).filter(term => {
    const key = term.toLocaleLowerCase("vi");
    if (term.length < 2 || seen.has(key) || isInternalUrl(term)) return false;
    seen.add(key);
    return true;
  });
}
