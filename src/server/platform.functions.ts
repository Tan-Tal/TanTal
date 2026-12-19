import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabase } from "@/integrations/supabase/client";
import { contactSchema, newsletterSchema } from "@/lib/forms";
import { escapeHtml, formatTextAsSafeHtml, sanitizeEmailHeader } from "@/lib/security";

export const getPlatformHealthServer = createServerFn({ method: "GET" }).handler(async () => {
  const { getPlatformHealth } = await import("@/server/platform.server");
  return getPlatformHealth();
});

export const submitContactServer = createServerFn({ method: "POST" })
  .validator((raw: unknown) => contactSchema.extend({ website: z.string().optional() }).parse(raw))
  .handler(async ({ data }) => {
    if (data.website) return { ok: true, emailSent: false };

    const { checkRateLimit, getClientIp, sendTransactionalEmail } =
      await import("@/server/platform.server");

    const ip = getClientIp();
    if (!checkRateLimit(`contact:${ip}`, 5, 60_000)) {
      throw new Error("Too many messages sent recently. Please wait a minute and try again.");
    }

    const { error } = await supabase.from("contact_messages").insert({
      name: data.name,
      email: data.email,
      message: data.message,
    });
    if (error) {
      throw new Error("Could not deliver your message. Please try again.");
    }

    const adminEmail = process.env["CONTACT_NOTIFY_EMAIL"];
    let emailSent = false;
    if (adminEmail) {
      const safeName = sanitizeEmailHeader(data.name);
      const safeEmail = sanitizeEmailHeader(data.email);
      const mail = await sendTransactionalEmail({
        to: adminEmail,
        subject: `[Tantal Club] New contact message from ${safeName}`,
        text: `From: ${safeName} (${safeEmail})\n\n${data.message}`,
        html: `<p><strong>From:</strong> ${escapeHtml(safeName)} (${escapeHtml(safeEmail)})</p><p>${formatTextAsSafeHtml(data.message)}</p>`,
      });
      emailSent = mail.sent;
    }

    return { ok: true, emailSent };
  });

export const subscribeNewsletterServer = createServerFn({ method: "POST" })
  .validator((raw: unknown) =>
    newsletterSchema.extend({ website: z.string().optional() }).parse(raw),
  )
  .handler(async ({ data }) => {
    if (data.website) return { ok: true };

    const { checkRateLimit, getClientIp } = await import("@/server/platform.server");
    const ip = getClientIp();
    if (!checkRateLimit(`newsletter:${ip}`, 6, 60_000)) {
      throw new Error("Please wait a moment before submitting again.");
    }

    const { dbRpc } = await import("@/lib/db");
    await dbRpc("subscribe_newsletter", {
      _first_name: data.firstName,
      _last_name: data.lastName,
      _email: data.email,
      _consent: data.agreed,
    });

    return { ok: true };
  });

export const unsubscribeNewsletterServer = createServerFn({ method: "POST" })
  .validator((raw: unknown) => z.object({ token: z.string().uuid() }).parse(raw))
  .handler(async ({ data }) => {
    const { checkRateLimit, getClientIp } = await import("@/server/platform.server");
    const ip = getClientIp();
    if (!checkRateLimit(`unsub:${ip}`, 10, 60_000)) {
      throw new Error("Too many unsubscribe requests. Please try again shortly.");
    }

    const { dbRpc } = await import("@/lib/db");
    const unsubscribed = await dbRpc<boolean>("unsubscribe_newsletter", { _token: data.token });
    return { unsubscribed };
  });

export const exportMembersCsvServer = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: staffCheck } = await context.supabase.rpc("is_staff", {
      _user_id: context.userId,
    });
    if (!staffCheck) {
      throw new Error("Forbidden: staff role required to export member directory.");
    }

    const { buildCsv } = await import("@/server/platform.server");
    const { data: rows, error } = await context.supabase
      .from("member_directory")
      .select("display_name, role_label, points, skills, joined_at")
      .order("points", { ascending: false });

    if (error) throw new Error(error.message);

    const csv = buildCsv(
      ["Display Name", "Role", "Points", "Skills", "Joined"],
      (rows ?? []).map((r) => [
        r.display_name ?? "Anonymous Member",
        r.role_label,
        r.points,
        (r.skills ?? []).join("; "),
        r.joined_at,
      ]),
    );

    return { csv, filename: `tantal-members-${new Date().toISOString().slice(0, 10)}.csv` };
  });

export const notifyUserDecisionServer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((raw: unknown) =>
    z
      .object({
        toEmail: z.string().email(),
        subject: z.string().min(3).max(160),
        message: z.string().min(5).max(3000),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: staffCheck } = await context.supabase.rpc("is_staff", {
      _user_id: context.userId,
    });
    if (!staffCheck) {
      throw new Error("Forbidden: only core team or admins can send official emails.");
    }

    const { sendTransactionalEmail } = await import("@/server/platform.server");
    return await sendTransactionalEmail({
      to: sanitizeEmailHeader(data.toEmail),
      subject: sanitizeEmailHeader(data.subject),
      text: data.message,
      html: `<div style="font-family:sans-serif;line-height:1.5">${formatTextAsSafeHtml(data.message)}</div>`,
    });
  });

export const runEventRemindersCronServer = createServerFn({ method: "POST" }).handler(async () => {
  const { runScheduledRemindersJob } = await import("@/server/platform.server");
  return await runScheduledRemindersJob();
});
