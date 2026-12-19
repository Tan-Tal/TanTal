import { beforeEach, describe, expect, it } from "vitest";
import {
  createRateLimiter,
  escapeHtml,
  extractClientIp,
  formatTextAsSafeHtml,
  sanitizeEmailHeader,
} from "@/lib/security";
import { dispatchEventReminders, runScheduledRemindersJob } from "@/server/platform.server";

describe("Security Helpers", () => {
  it("escapes HTML and safely preserves line breaks", () => {
    expect(escapeHtml(`<script>alert("xss' & test")</script>`)).toBe(
      "&lt;script&gt;alert(&quot;xss&#39; &amp; test&quot;)&lt;/script&gt;",
    );
    expect(formatTextAsSafeHtml("Line 1\n<b>Bold</b>")).toBe("Line 1<br />&lt;b&gt;Bold&lt;/b&gt;");
  });

  it("strips CRLF and control characters from email headers", () => {
    expect(sanitizeEmailHeader("Alice\r\nBcc: attacker@evil.com")).toBe(
      "Alice Bcc: attacker@evil.com",
    );
    expect(sanitizeEmailHeader("Subject\u0000Test\nLine")).toBe("Subject Test Line");
  });

  it("extracts client IP safely prioritizing platform headers and rightmost XFF", () => {
    expect(
      extractClientIp(
        new Headers({
          "x-forwarded-for": "10.0.0.1, 198.51.100.2",
          "x-vercel-forwarded-for": "203.0.113.9",
        }),
      ),
    ).toBe("203.0.113.9");

    expect(
      extractClientIp(
        new Headers({
          "x-forwarded-for": "spoofed.ip, 198.51.100.44",
        }),
      ),
    ).toBe("198.51.100.44");

    expect(extractClientIp(new Headers())).toBe("unknown");
  });

  it("enforces quota and auto-prunes bounded rate limiter buckets", () => {
    const limiter = createRateLimiter({ maxEntries: 3 });
    expect(limiter.check("a", 2, 60_000, 1000)).toBe(true);
    expect(limiter.check("a", 2, 60_000, 1001)).toBe(true);
    expect(limiter.check("a", 2, 60_000, 1002)).toBe(false);
    expect(limiter.check("a", 2, 60_000, 62_000)).toBe(true);

    limiter.check("b", 2, 60_000, 62_001);
    limiter.check("c", 2, 60_000, 62_002);
    expect(limiter.size()).toBe(3);

    limiter.check("d", 2, 60_000, 62_003);
    expect(limiter.size()).toBeLessThanOrEqual(3);
  });
});

describe("Cron Authentication & Reminder Deduplication", () => {
  beforeEach(() => {
    process.env["LOVABLE_CRON_SECRET"] = "super-secret-cron-token";
  });

  it("rejects missing request context or unauthorized cron tokens", async () => {
    await expect(runScheduledRemindersJob()).rejects.toThrow("HTTP request context is required");

    const badReq = new Request("https://example.com/cron", {
      headers: { authorization: "Bearer wrong-token" },
    });
    await expect(runScheduledRemindersJob(badReq)).rejects.toThrow("401");
  });

  it("filters registered attendees and deduplicates reminders sent within 24h", async () => {
    const insertedNotifs: Array<Record<string, unknown>> = [];
    const seenEqCalls: Array<[string, unknown]> = [];

    const makeBuilder = (table: string) => {
      const builder = {
        select: () => builder,
        eq(col: string, val: unknown) {
          seenEqCalls.push([col, val]);
          return builder;
        },
        gte: () => builder,
        lte: () => builder,
        then(resolve: (res: { data: unknown; error: null }) => void) {
          if (table === "events") {
            resolve({
              data: [
                {
                  id: "evt-1",
                  title: "Hack Night",
                  starts_at: "2026-12-20T12:00:00Z",
                  location: "Lab 3",
                },
              ],
              error: null,
            });
          } else if (table === "notifications") {
            resolve({
              data: [{ user_id: "user-already", title: "Reminder: Hack Night starts within 24h" }],
              error: null,
            });
          } else if (table === "event_registrations") {
            resolve({
              data: [{ user_id: "user-already" }, { user_id: "user-new" }],
              error: null,
            });
          } else {
            resolve({ data: [], error: null });
          }
        },
        async insert(row: Record<string, unknown>) {
          insertedNotifs.push(row);
          return { error: null };
        },
      };
      return builder;
    };

    const mockAdmin = { from: (table: string) => makeBuilder(table) } as never;
    const res = await dispatchEventReminders(mockAdmin, new Date("2026-12-19T13:00:00Z"));

    expect(res).toEqual({ ok: true, remindersSent: 1 });
    expect(insertedNotifs.length).toBe(1);
    expect(insertedNotifs[0]?.["user_id"]).toBe("user-new");
    expect(seenEqCalls.some(([col, val]) => col === "status" && val === "registered")).toBe(true);
  });
});
