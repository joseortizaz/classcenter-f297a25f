import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// ---------- helpers ----------
function newCaseCode(): string {
  // 12 alphanumeric chars in 3 groups → ~62 bits (base32-ish). Add a 4th group for >96 bits.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars
  const bytes = new Uint8Array(16);
  (globalThis.crypto as Crypto).getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `CC-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}`;
}

async function hashCaseCode(code: string): Promise<string> {
  const enc = new TextEncoder().encode(`ccdr:${code}`);
  const buf = await (globalThis.crypto as Crypto).subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function rateLimit(key: string, max = 10, windowSec = 60) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("rate_limit_check", {
    _key: key, _window_seconds: windowSec, _max_hits: max,
  });
  if (error) return; // fail-open on RPC error
  if (data === false) throw new Error("Demasiadas solicitudes. Intenta más tarde.");
}

function getClientIp(): string {
  try {
    // @ts-ignore
    const { getRequestHeader } = require("@tanstack/react-start/server");
    return (
      getRequestHeader("cf-connecting-ip") ||
      getRequestHeader("x-real-ip") ||
      (getRequestHeader("x-forwarded-for") || "").split(",")[0].trim() ||
      "unknown"
    );
  } catch {
    return "unknown";
  }
}

// ---------- schemas ----------
const submitSchema = z.object({
  tenant_slug: z.string().min(1).max(80),
  category: z.enum(["bullying", "acoso", "violencia", "autolesion", "drogas", "discriminacion", "otro"]),
  severity: z.enum(["baja", "media", "alta", "critica"]),
  subject_type: z.enum(["self", "student", "staff", "unknown"]),
  subject_student_name: z.string().max(200).optional().or(z.literal("")),
  reporter_role: z.enum(["student", "parent", "teacher", "otro"]),
  narrative: z.string().trim().min(20).max(6000),
  is_anonymous: z.boolean(),
});

// ---------- public: submit ----------
export const submitAnonymousReport = createServerFn({ method: "POST" })
  .inputValidator((d) => submitSchema.parse(d))
  .handler(async ({ data }) => {
    await rateLimit(`report_submit:${getClientIp()}`, 5, 60);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { encryptNote } = await import("./wellbeing-crypto.server");

    const { data: tenant, error: te } = await supabaseAdmin
      .from("tenants").select("id, name").eq("slug", data.tenant_slug).maybeSingle();
    if (te) throw new Error(te.message);
    if (!tenant) throw new Error("Colegio no encontrado.");

    const code = newCaseCode();
    const code_hash = await hashCaseCode(code);
    const narrativeFull = data.subject_student_name
      ? `[Sobre: ${data.subject_student_name}]\n\n${data.narrative}`
      : data.narrative;
    const enc = encryptNote(narrativeFull);

    const { data: rep, error } = await supabaseAdmin
      .from("wellbeing_reports")
      .insert({
        tenant_id: tenant.id,
        case_code_hash: code_hash,
        is_anonymous: true, // hard-forced for anonymous public form
        reporter_user_id: null,
        reporter_role: data.reporter_role,
        category: data.category,
        severity: data.severity,
        subject_type: data.subject_type,
        ciphertext: enc.ciphertext, iv: enc.iv, auth_tag: enc.auth_tag, key_version: 1,
      })
      .select("id").single();
    if (error) throw new Error(error.message);

    // Notify psychologists + admins (no content leak)
    const { data: staff } = await supabaseAdmin
      .from("user_roles").select("user_id")
      .eq("tenant_id", tenant.id).in("role", ["psychologist", "admin"] as any);
    const seen = new Set<string>();
    for (const s of staff ?? []) {
      if (seen.has(s.user_id)) continue;
      seen.add(s.user_id);
      await supabaseAdmin.from("notifications").insert({
        tenant_id: tenant.id, user_id: s.user_id, kind: "wellbeing",
        title: `Nuevo reporte anónimo · severidad ${data.severity}`,
        body: `Categoría: ${data.category}. Revisar en Buzón anónimo.`,
        link: "/bienestar/gestion?tab=inbox",
      });
    }

    return { case_code: code, id: rep.id };
  });

// ---------- public: view case ----------
const codeSchema = z.object({ case_code: z.string().trim().min(8).max(40) });

export const getReportByCaseCode = createServerFn({ method: "POST" })
  .inputValidator((d) => codeSchema.parse(d))
  .handler(async ({ data }) => {
    await rateLimit(`report_lookup:${getClientIp()}`, 20, 60);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { decryptNote } = await import("./wellbeing-crypto.server");
    const hash = await hashCaseCode(data.case_code.trim().toUpperCase());
    const { data: rep, error } = await supabaseAdmin
      .from("wellbeing_reports")
      .select("id, tenant_id, category, severity, status, created_at, updated_at, ciphertext, iv, auth_tag")
      .eq("case_code_hash", hash).maybeSingle();
    if (error) throw new Error(error.message);
    if (!rep) throw new Error("Código no encontrado.");

    let narrative = "";
    try { narrative = decryptNote({ ciphertext: rep.ciphertext, iv: rep.iv, auth_tag: rep.auth_tag }); } catch { narrative = "(no se pudo descifrar)"; }

    const { data: msgs } = await supabaseAdmin
      .from("wellbeing_report_messages")
      .select("id, direction, ciphertext, iv, auth_tag, created_at")
      .eq("report_id", rep.id).order("created_at", { ascending: true });

    const messages = (msgs ?? []).map((m: any) => {
      let text = ""; try { text = decryptNote({ ciphertext: m.ciphertext, iv: m.iv, auth_tag: m.auth_tag }); } catch {}
      return { id: m.id, direction: m.direction, text, created_at: m.created_at };
    });

    return {
      id: rep.id, category: rep.category, severity: rep.severity, status: rep.status,
      created_at: rep.created_at, updated_at: rep.updated_at, narrative, messages,
    };
  });

// ---------- public: reporter replies ----------
const postSchema = z.object({ case_code: z.string().min(8).max(40), message: z.string().trim().min(1).max(3000) });
export const postReporterMessage = createServerFn({ method: "POST" })
  .inputValidator((d) => postSchema.parse(d))
  .handler(async ({ data }) => {
    await rateLimit(`report_reply:${getClientIp()}`, 10, 60);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { encryptNote } = await import("./wellbeing-crypto.server");
    const hash = await hashCaseCode(data.case_code.trim().toUpperCase());
    const { data: rep } = await supabaseAdmin
      .from("wellbeing_reports").select("id, tenant_id").eq("case_code_hash", hash).maybeSingle();
    if (!rep) throw new Error("Código no encontrado.");
    const enc = encryptNote(data.message);
    const { error } = await supabaseAdmin.from("wellbeing_report_messages").insert({
      tenant_id: rep.tenant_id, report_id: rep.id, direction: "from_reporter",
      sender_user_id: null,
      ciphertext: enc.ciphertext, iv: enc.iv, auth_tag: enc.auth_tag, key_version: 1,
    });
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("wellbeing_reports").update({ updated_at: new Date().toISOString() }).eq("id", rep.id);
    return { ok: true };
  });

// ---------- staff ----------
export const listReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("wellbeing_reports")
      .select("id, category, severity, status, assigned_to, created_at, updated_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const getReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: rep, error } = await supabase
      .from("wellbeing_reports")
      .select("id, tenant_id, category, severity, status, assigned_to, reporter_role, subject_type, subject_student_id, created_at, updated_at, ciphertext, iv, auth_tag")
      .eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!rep) throw new Error("No encontrado");
    const { decryptNote } = await import("./wellbeing-crypto.server");
    let narrative = ""; try { narrative = decryptNote({ ciphertext: rep.ciphertext, iv: rep.iv, auth_tag: rep.auth_tag }); } catch { narrative = "(no se pudo descifrar)"; }
    const { data: msgs } = await supabase
      .from("wellbeing_report_messages").select("id, direction, ciphertext, iv, auth_tag, created_at")
      .eq("report_id", rep.id).order("created_at", { ascending: true });
    const messages = (msgs ?? []).map((m: any) => {
      let text = ""; try { text = decryptNote({ ciphertext: m.ciphertext, iv: m.iv, auth_tag: m.auth_tag }); } catch {}
      return { id: m.id, direction: m.direction, text, created_at: m.created_at };
    });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("wellbeing_report_audit").insert({
      tenant_id: rep.tenant_id, report_id: rep.id, action: "viewed", actor_id: userId, actor_role: "staff",
    });
    return { id: rep.id, category: rep.category, severity: rep.severity, status: rep.status,
      assigned_to: rep.assigned_to, reporter_role: rep.reporter_role, subject_type: rep.subject_type,
      created_at: rep.created_at, updated_at: rep.updated_at, narrative, messages };
  });

export const updateReportStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    id: z.string().uuid(),
    status: z.enum(["nuevo", "en_revision", "en_intervencion", "derivado", "cerrado"]),
    closure_reason: z.string().max(1000).optional().or(z.literal("")),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const patch: any = { status: data.status };
    if (data.status === "cerrado") { patch.closed_at = new Date().toISOString(); patch.closure_reason = data.closure_reason || null; }
    const { error } = await context.supabase.from("wellbeing_reports").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rep } = await supabaseAdmin.from("wellbeing_reports").select("tenant_id").eq("id", data.id).maybeSingle();
    if (rep) await supabaseAdmin.from("wellbeing_report_audit").insert({
      tenant_id: rep.tenant_id, report_id: data.id, action: `status:${data.status}`, actor_id: context.userId, actor_role: "staff",
    });
    return { ok: true };
  });

export const postStaffMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ report_id: z.string().uuid(), message: z.string().trim().min(1).max(3000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rep } = await context.supabase
      .from("wellbeing_reports").select("tenant_id").eq("id", data.report_id).maybeSingle();
    if (!rep) throw new Error("No encontrado");
    const { encryptNote } = await import("./wellbeing-crypto.server");
    const enc = encryptNote(data.message);
    const { error } = await context.supabase.from("wellbeing_report_messages").insert({
      tenant_id: rep.tenant_id, report_id: data.report_id, direction: "from_staff",
      sender_user_id: context.userId,
      ciphertext: enc.ciphertext, iv: enc.iv, auth_tag: enc.auth_tag, key_version: 1,
    });
    if (error) throw new Error(error.message);
    await context.supabase.from("wellbeing_reports").update({ updated_at: new Date().toISOString() }).eq("id", data.report_id);
    return { ok: true };
  });

export const assignReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), psychologist_id: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("wellbeing_reports")
      .update({ assigned_to: data.psychologist_id }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
