// Server-only helper to enqueue and send emails via Resend, honoring user preferences.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type EmailKind = "academic" | "finance" | "communication" | "wellbeing";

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

export async function enqueueEmailForUser(opts: {
  userId: string;
  tenantId: string | null;
  kind: EmailKind;
  subject: string;
  html: string;
  idempotencyKey?: string;
}) {
  // Fetch user email + prefs
  const { data: userRow } = await supabaseAdmin.auth.admin.getUserById(opts.userId);
  const email = userRow?.user?.email;
  if (!email) return { skipped: "no_email" as const };

  const { data: prefs } = await supabaseAdmin
    .from("notification_preferences").select("*").eq("user_id", opts.userId).maybeSingle();
  const emailEnabled = prefs?.email_enabled ?? false; // default off; user must opt in
  const kinds: string[] = prefs?.email_kinds ?? ["academic", "finance", "communication", "wellbeing"];
  if (!emailEnabled) return { skipped: "email_disabled" as const };
  if (!kinds.includes(opts.kind)) return { skipped: "kind_disabled" as const };

  let scheduled_for = new Date();
  if (inQuietHours(prefs?.quiet_hours_start, prefs?.quiet_hours_end)) {
    scheduled_for = nextAfterQuietHours(prefs?.quiet_hours_end ?? 8);
  }

  const { error } = await supabaseAdmin.from("email_queue").insert({
    tenant_id: opts.tenantId,
    user_id: opts.userId,
    to_email: email,
    kind: opts.kind,
    subject: opts.subject,
    html: opts.html,
    idempotency_key: opts.idempotencyKey ?? null,
    scheduled_for: scheduled_for.toISOString(),
  });
  if (error && !String(error.message).includes("duplicate")) {
    console.error("enqueue email error", error);
    return { skipped: "db_error" as const };
  }
  return { queued: true as const };
}

export async function sendViaResend(opts: { to: string; from: string; subject: string; html: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY no configurada");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: opts.from, to: [opts.to], subject: opts.subject, html: opts.html }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`Resend ${res.status}: ${body}`);
  try { return JSON.parse(body); } catch { return { id: null }; }
}

export function defaultFromForTenant(name: string | null | undefined) {
  const domain = process.env.RESEND_FROM_DOMAIN || "notify.classcenterdr.com";
  const clean = (name || "Class Center").replace(/[<>]/g, "");
  return `${clean} <notify@${domain}>`;
}
