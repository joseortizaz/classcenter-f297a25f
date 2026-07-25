// Server-only helper that enqueues emails into the native Lovable Emails pipeline
// (`pgmq` queue `transactional_emails`), which is drained by the shared route
// `/lovable/email/queue/process` scheduled by `email_queue_wake` -> pg_cron.
//
// Preferences (email_enabled, email_kinds) are honored here. Quiet hours defer
// the email into our legacy `email_queue` table, which is flushed into the
// native queue by the DB function `public.flush_email_queue()` (pg_cron, every
// 5 minutes).

import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type EmailKind = "academic" | "finance" | "communication" | "wellbeing";

const SENDER_DOMAIN = process.env.RESEND_FROM_DOMAIN || "notify.classcenterdr.com";

function inQuietHours(start: number | null | undefined, end: number | null | undefined) {
  if (start == null || end == null) return false;
  const h = new Date().getUTCHours();
  if (start === end) return false;
  return start < end ? h >= start && h < end : h >= start || h < end;
}

function nextAfterQuietHours(end: number): Date {
  const d = new Date();
  d.setUTCMinutes(0, 0, 0);
  const now = d.getUTCHours();
  d.setUTCHours(end);
  if (end <= now) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

export function defaultFromForTenant(name: string | null | undefined) {
  const clean = (name || "Class Center").replace(/[<>"]/g, "").trim() || "Class Center";
  return `${clean} <notify@${SENDER_DOMAIN}>`;
}

function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*/g, "\n\n")
    .trim();
}

function newUuid(): string {
  // Cloudflare Workers / Node both expose crypto.randomUUID
  return (globalThis.crypto as Crypto).randomUUID();
}

/** Enqueues a message directly into the native pgmq transactional_emails queue.
 *  Also logs an `email_log` audit row and (best effort) `email_send_log` pending row. */
async function getOrCreateUnsubscribeToken(email: string): Promise<string> {
  const { data: existing } = await supabaseAdmin
    .from("email_unsubscribe_tokens")
    .select("token")
    .eq("email", email)
    .maybeSingle();
  if (existing?.token) return existing.token;
  const token = newUuid().replace(/-/g, "") + newUuid().replace(/-/g, "");
  await supabaseAdmin.from("email_unsubscribe_tokens").insert({ email, token });
  const { data: fresh } = await supabaseAdmin
    .from("email_unsubscribe_tokens").select("token").eq("email", email).maybeSingle();
  return fresh?.token ?? token;
}

async function enqueueNative(opts: {
  to: string;
  tenantName: string | null;
  subject: string;
  html: string;
  kind: EmailKind;
  tenantId: string | null;
  userId: string | null;
  idempotencyKey?: string;
}) {
  const messageId = newUuid();
  const from = defaultFromForTenant(opts.tenantName);
  const unsubscribe_token = await getOrCreateUnsubscribeToken(opts.to);
  const payload = {
    to: opts.to,
    from,
    sender_domain: SENDER_DOMAIN,
    subject: opts.subject,
    html: opts.html,
    text: htmlToText(opts.html),
    purpose: "transactional",
    label: opts.kind,
    idempotency_key: opts.idempotencyKey ?? messageId,
    unsubscribe_token,
    message_id: messageId,
    queued_at: new Date().toISOString(),
  };
  const { error } = await supabaseAdmin.rpc("enqueue_email", {
    queue_name: "transactional_emails",
    payload: payload as any,
  });
  if (error) {
    console.error("enqueue_email RPC failed", error);
    await supabaseAdmin.from("email_log").insert({
      tenant_id: opts.tenantId, user_id: opts.userId, to_email: opts.to,
      kind: opts.kind, subject: opts.subject, status: "error", error: error.message,
    });
    return { queued: false as const, error: error.message };
  }
  await supabaseAdmin.from("email_log").insert({
    tenant_id: opts.tenantId, user_id: opts.userId, to_email: opts.to,
    kind: opts.kind, subject: opts.subject, status: "queued", provider_id: messageId,
  });
  return { queued: true as const, messageId };
}

export async function enqueueEmailForUser(opts: {
  userId: string;
  tenantId: string | null;
  kind: EmailKind;
  subject: string;
  html: string;
  idempotencyKey?: string;
}) {
  const { data: userRow } = await supabaseAdmin.auth.admin.getUserById(opts.userId);
  const email = userRow?.user?.email;
  if (!email) return { skipped: "no_email" as const };

  const { data: prefs } = await supabaseAdmin
    .from("notification_preferences").select("*").eq("user_id", opts.userId).maybeSingle();
  const emailEnabled = prefs?.email_enabled ?? false;
  const kinds: string[] = prefs?.email_kinds ?? ["academic", "finance", "communication", "wellbeing"];
  if (!emailEnabled) return { skipped: "email_disabled" as const };
  if (!kinds.includes(opts.kind)) return { skipped: "kind_disabled" as const };

  // Look up tenant display name once for the From header.
  let tenantName: string | null = null;
  if (opts.tenantId) {
    const { data: t } = await supabaseAdmin
      .from("tenants").select("name").eq("id", opts.tenantId).maybeSingle();
    tenantName = t?.name ?? null;
  }

  // Quiet hours: buffer in `email_queue` for the scheduled flush.
  if (inQuietHours(prefs?.quiet_hours_start, prefs?.quiet_hours_end)) {
    const scheduled = nextAfterQuietHours(prefs?.quiet_hours_end ?? 8);
    const { error } = await supabaseAdmin.from("email_queue").insert({
      tenant_id: opts.tenantId, user_id: opts.userId, to_email: email,
      kind: opts.kind, subject: opts.subject, html: opts.html,
      idempotency_key: opts.idempotencyKey ?? null,
      scheduled_for: scheduled.toISOString(),
    });
    if (error && !String(error.message).includes("duplicate")) {
      console.error("defer email enqueue error", error);
      return { skipped: "db_error" as const };
    }
    return { deferred: true as const, scheduled_for: scheduled.toISOString() };
  }

  const result = await enqueueNative({
    to: email,
    tenantName,
    subject: opts.subject,
    html: opts.html,
    kind: opts.kind,
    tenantId: opts.tenantId,
    userId: opts.userId,
    idempotencyKey: opts.idempotencyKey,
  });
  if (!result.queued) return { skipped: "enqueue_failed" as const };
  return { queued: true as const, messageId: result.messageId };
}
