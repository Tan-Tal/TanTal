const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

export function formatTextAsSafeHtml(text: string): string {
  return escapeHtml(text).replace(/\r\n|\r|\n/g, "<br />");
}

export function sanitizeEmailHeader(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\r\n\u0000-\u001F\u007F]+/g, " ").trim();
}

export function extractClientIp(headers: Pick<Headers, "get"> | null | undefined): string {
  if (!headers) return "unknown";

  const directHeaders = ["x-vercel-forwarded-for", "cf-connecting-ip", "x-real-ip"];
  for (const name of directHeaders) {
    const val = headers.get(name)?.trim();
    if (val) {
      const candidate = val.split(",")[0]?.trim();
      if (candidate) return candidate;
    }
  }

  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const rightmost = parts.at(-1);
    if (rightmost) return rightmost;
  }

  return "unknown";
}

type RateBucket = { count: number; resetAt: number };

export function createRateLimiter({
  maxEntries = 2000,
}: {
  maxEntries?: number;
} = {}) {
  const buckets = new Map<string, RateBucket>();

  function pruneExpired(now: number) {
    for (const [k, b] of buckets.entries()) {
      if (now >= b.resetAt) {
        buckets.delete(k);
      }
    }
  }

  return {
    check(key: string, maxRequests = 10, windowMs = 60_000, now = Date.now()): boolean {
      const existing = buckets.get(key);
      if (existing && now < existing.resetAt) {
        if (existing.count >= maxRequests) return false;
        existing.count += 1;
        return true;
      }

      if (buckets.size >= maxEntries) {
        pruneExpired(now);
      }
      while (buckets.size >= maxEntries) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey === undefined) break;
        buckets.delete(oldestKey);
      }

      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    },
    size(): number {
      return buckets.size;
    },
    reset(): void {
      buckets.clear();
    },
  };
}
