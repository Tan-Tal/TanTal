const DEFAULT_REDIRECT_PATH = "/dashboard";

const OAUTH_ERROR_KEYS = ["error", "error_code", "error_description"] as const;

export function sanitizeNextPath(
  raw: string | null | undefined,
  fallback = DEFAULT_REDIRECT_PATH,
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, "https://tantal.local");
    if (parsed.origin !== "https://tantal.local") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

export function extractOAuthError(
  search: string,
  hash: string,
): { message: string | null; cleanedPath: string | null } {
  const searchParams = new URLSearchParams(search);
  const hashRaw = hash.startsWith("#") ? hash.slice(1) : hash;
  const hashParams = new URLSearchParams(hashRaw);

  const rawDescription =
    searchParams.get("error_description") ??
    hashParams.get("error_description") ??
    searchParams.get("error") ??
    hashParams.get("error");

  const hasErrorParams = OAUTH_ERROR_KEYS.some((k) => searchParams.has(k) || hashParams.has(k));

  if (!hasErrorParams) {
    return { message: null, cleanedPath: null };
  }

  for (const key of OAUTH_ERROR_KEYS) {
    searchParams.delete(key);
    hashParams.delete(key);
  }

  const nextSearch = searchParams.toString();
  const nextHash = hashParams.toString();
  const cleanedPath = `${nextSearch ? `?${nextSearch}` : ""}${nextHash ? `#${nextHash}` : ""}`;

  const decoded = rawDescription ? safeDecode(rawDescription).trim() : "";
  return {
    message: decoded || "Google sign-in could not be completed. Please try again.",
    cleanedPath,
  };
}
