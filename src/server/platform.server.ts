import "@tanstack/react-start/server-only";
import { getRequest } from "@tanstack/react-start/server";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import type { UntypedTableQuery } from "@/lib/db";
import { createRateLimiter, extractClientIp, sanitizeEmailHeader } from "@/lib/security";
export { buildCsv, sanitizeCsvCell } from "@/lib/csv";

type AdminClient = NonNullable<Awaited<ReturnType<typeof getOptionalSupabaseAdmin>>>;

function adminFrom(admin: AdminClient, table: string): UntypedTableQuery {
  return (admin as unknown as { from: (t: string) => UntypedTableQuery }).from(table);
}

const serverRateLimiter = createRateLimiter({ maxEntries: 2000 });

function tryGetRequest(): Request | undefined {
  try {
    return getRequest() ?? undefined;
  } catch {
    return undefined;
  }
}

export function getClientIp(): string {
  const req = tryGetRequest();
  return extractClientIp(req?.headers);
}

export function checkRateLimit(key: string, maxRequests = 10, windowMs = 60_000): boolean {
  return serverRateLimiter.check(key, maxRequests, windowMs);
}

export async function getOptionalSupabaseAdmin() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ sent: boolean; configured: boolean; error?: string }> {
  const apiKey = process.env["RESEND_API_KEY"];
  const from = sanitizeEmailHeader(
    process.env["EMAIL_FROM"] || "Tantal Club <noreply@tantal.club>",
  );
  const to = sanitizeEmailHeader(input.to);
  const subject = sanitizeEmailHeader(input.subject);

  if (!apiKey) {
    return { sent: false, configured: false };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html: input.html,
        text: input.text,
      }),
    });
    if (!res.ok) {
      const msg = await res.text();
      return { sent: false, configured: true, error: msg || `HTTP ${res.status}` };
    }
    return { sent: true, configured: true };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      error: err instanceof Error ? err.message : "Email request failed",
    };
  }
}

export async function dispatchEventReminders(admin: AdminClient, now = new Date()) {
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const { data: eventsData, error: eventsErr } = await adminFrom(admin, "events")
    .select("id, title, starts_at, location")
    .eq("is_published", true)
    .gte("starts_at", now.toISOString())
    .lte("starts_at", next24h.toISOString());

  if (eventsErr) {
    throw new Error(eventsErr.message);
  }

  const events = (eventsData ?? []) as Array<{
    id: string;
    title: string;
    starts_at: string;
    location: string | null;
  }>;

  const { data: recentNotifs } = await admin
    .from("notifications")
    .select("user_id, title")
    .eq("link", "/events")
    .gte("created_at", since24h.toISOString());

  const sentKeys = new Set((recentNotifs ?? []).map((n) => `${n.user_id}::${n.title}`));

  let remindersSent = 0;
  for (const ev of events) {
    const { data: regsData } = await adminFrom(admin, "event_registrations")
      .select("user_id")
      .eq("event_id", ev.id)
      .eq("status", "registered");

    const regs = (regsData ?? []) as Array<{ user_id: string }>;
    const title = `Reminder: ${ev.title} starts within 24h`;
    const body = `Location: ${ev.location ?? "TBA"}`;

    for (const reg of regs) {
      const dedupKey = `${reg.user_id}::${title}`;
      if (sentKeys.has(dedupKey)) continue;

      const { error: insertErr } = await admin.from("notifications").insert({
        user_id: reg.user_id,
        title,
        body,
        link: "/events",
      });
      if (!insertErr) {
        sentKeys.add(dedupKey);
        remindersSent += 1;
      }
    }
  }

  return { ok: true, remindersSent };
}

export async function runScheduledRemindersJob(requestArg?: Request) {
  const req = requestArg ?? tryGetRequest();
  if (!req) {
    throw new Error("Unauthorized: HTTP request context is required.");
  }

  const authResponse = await authenticateCronRequest(req);
  if (authResponse) {
    const body = await authResponse.text().catch(() => "Unauthorized");
    throw new Error(`Cron authentication failed (${authResponse.status}): ${body}`);
  }

  const admin = await getOptionalSupabaseAdmin();
  if (!admin) {
    return { ok: true, remindersSent: 0, note: "SUPABASE_SERVICE_ROLE_KEY not configured" };
  }

  return await dispatchEventReminders(admin);
}

export function getPlatformHealth() {
  return {
    ok: true,
    services: {
      supabaseConfigured: Boolean(
        (process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"]) &&
        (process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"]),
      ),
      serviceRoleConfigured: Boolean(process.env["SUPABASE_SERVICE_ROLE_KEY"]),
      emailConfigured: Boolean(process.env["RESEND_API_KEY"]),
      cronConfigured: Boolean(process.env["LOVABLE_CRON_SECRET"]),
    },
    timestamp: new Date().toISOString(),
  };
}
