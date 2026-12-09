import "@tanstack/react-start/server-only";
import { getRequest } from "@tanstack/react-start/server";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
export { buildCsv, sanitizeCsvCell } from "@/lib/csv";

type RateBucket = { count: number; resetAt: number };
const rateBuckets = new Map<string, RateBucket>();

export function getClientIp(): string {
  const req = getRequest();
  const forwarded = req?.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req?.headers.get("x-real-ip") ?? "local";
}

export function checkRateLimit(key: string, maxRequests = 10, windowMs = 60_000): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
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
  const from = process.env["EMAIL_FROM"] || "Tantal Club <noreply@tantal.club>";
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
        to: [input.to],
        subject: input.subject,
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

export async function runScheduledRemindersJob() {
  const req = getRequest();
  authenticateCronRequest(req ?? undefined);
  const admin = await getOptionalSupabaseAdmin();
  if (!admin) {
    return { ok: true, remindersSent: 0, note: "SUPABASE_SERVICE_ROLE_KEY not configured" };
  }

  const now = new Date();
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const { data: events } = await admin
    .from("events")
    .select("id, title, starts_at, location")
    .gte("starts_at", now.toISOString())
    .lte("starts_at", next24h.toISOString());

  let remindersSent = 0;
  for (const ev of events ?? []) {
    const { data: regs } = await admin
      .from("event_registrations")
      .select("user_id")
      .eq("event_id", ev.id);

    for (const reg of regs ?? []) {
      await admin.from("notifications").insert({
        user_id: reg.user_id,
        title: `Reminder: ${ev.title} starts within 24h`,
        body: `Location: ${ev.location ?? "TBA"}`,
        link: "/events",
      });
      remindersSent += 1;
    }
  }

  return { ok: true, remindersSent };
}
