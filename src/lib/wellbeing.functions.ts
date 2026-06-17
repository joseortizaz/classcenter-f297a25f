import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const riskEnum = z.enum(["green", "yellow", "red"]);
const referralTypeEnum = z.enum(["internal", "external"]);
const referralStatusEnum = z.enum(["pending", "in_progress", "completed", "cancelled"]);

// -------- Profile + role helper --------
async function profileTenant(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase
    .from("profiles")
    .select("tenant_id, full_name")
    .eq("id", ctx.userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.tenant_id) throw new Error("Usuario sin colegio asignado");
  return data as { tenant_id: string; full_name: string | null };
}

// =================== STUDENTS / FICHAS ===================
export const listStudents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("wellbeing_students")
      .select("id,full_name,grade,section,current_risk,risk_updated_at,birthdate")
      .order("full_name", { ascending: true });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const studentSchema = z.object({
  id: z.string().uuid().optional(),
  full_name: z.string().trim().min(1).max(150),
  birthdate: z.string().optional().or(z.literal("")),
  grade: z.string().trim().max(40).optional().or(z.literal("")),
  section: z.string().trim().max(20).optional().or(z.literal("")),
  guardian_name: z.string().trim().max(150).optional().or(z.literal("")),
  guardian_phone: z.string().trim().max(40).optional().or(z.literal("")),
  guardian_email: z.string().trim().max(255).optional().or(z.literal("")),
  background: z.string().trim().max(5000).optional().or(z.literal("")),
});

export const upsertStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => studentSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });
    const payload = {
      tenant_id: prof.tenant_id,
      full_name: data.full_name,
      birthdate: data.birthdate || null,
      grade: data.grade || null,
      section: data.section || null,
      guardian_name: data.guardian_name || null,
      guardian_phone: data.guardian_phone || null,
      guardian_email: data.guardian_email || null,
      background: data.background || null,
    };
    if (data.id) {
      const { data: row, error } = await supabase
        .from("wellbeing_students")
        .update(payload)
        .eq("id", data.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return row;
    }
    const { data: row, error } = await supabase
      .from("wellbeing_students")
      .insert({ ...payload, created_by: userId })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const getStudent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("wellbeing_students")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row;
  });

export const setRisk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ id: z.string().uuid(), risk: riskEnum }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("wellbeing_students")
      .update({
        current_risk: data.risk,
        risk_updated_at: new Date().toISOString(),
        risk_updated_by: userId,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// =================== LOGS / BITÁCORA CIFRADA ===================
export const listLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: rows, error } = await supabase
      .from("wellbeing_logs")
      .select("id,session_date,title,ciphertext,iv,auth_tag,risk_at_session,author_id,created_at")
      .eq("student_id", data.studentId)
      .order("session_date", { ascending: false });
    if (error) throw new Error(error.message);
    const { decryptNote } = await import("./wellbeing-crypto.server");
    return (rows ?? []).map((r: any) => {
      let body = "";
      try {
        body = decryptNote({ ciphertext: r.ciphertext, iv: r.iv, auth_tag: r.auth_tag });
      } catch {
        body = "[Error al descifrar nota]";
      }
      return {
        id: r.id,
        session_date: r.session_date,
        title: r.title,
        body,
        risk_at_session: r.risk_at_session,
        author_id: r.author_id,
        created_at: r.created_at,
      };
    });
  });

const logSchema = z.object({
  student_id: z.string().uuid(),
  session_date: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(20000),
  risk_at_session: riskEnum.optional(),
});

export const createLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => logSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });
    const { encryptNote } = await import("./wellbeing-crypto.server");
    const enc = encryptNote(data.body);
    const { error } = await supabase.from("wellbeing_logs").insert({
      tenant_id: prof.tenant_id,
      student_id: data.student_id,
      session_date: data.session_date,
      title: data.title,
      ciphertext: enc.ciphertext,
      iv: enc.iv,
      auth_tag: enc.auth_tag,
      risk_at_session: data.risk_at_session ?? null,
      author_id: userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("wellbeing_logs").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// =================== REFERRALS / DERIVACIONES ===================
export const listReferrals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ studentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("wellbeing_referrals")
      .select("*")
      .eq("student_id", data.studentId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const referralSchema = z.object({
  student_id: z.string().uuid(),
  referral_type: referralTypeEnum,
  specialist_name: z.string().trim().min(1).max(150),
  specialist_contact: z.string().trim().max(200).optional().or(z.literal("")),
  reason: z.string().trim().min(1).max(2000),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const createReferral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => referralSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });
    const { data: row, error } = await supabase
      .from("wellbeing_referrals")
      .insert({
        tenant_id: prof.tenant_id,
        student_id: data.student_id,
        referral_type: data.referral_type,
        specialist_name: data.specialist_name,
        specialist_contact: data.specialist_contact || null,
        reason: data.reason,
        notes: data.notes || null,
        created_by: userId,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const updateReferralStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ id: z.string().uuid(), status: referralStatusEnum }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("wellbeing_referrals")
      .update({ status: data.status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// =================== SIGNATURES / FIRMA DIGITAL ===================
const signatureSchema = z.object({
  subject_type: z.enum(["referral", "log", "report"]),
  subject_id: z.string().uuid(),
  content_hash: z.string().regex(/^[0-9a-f]{64}$/),
  signature_image: z.string().max(500_000).optional(),
  signer_role: z.string().trim().min(1).max(80),
});

export const createSignature = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => signatureSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });
    const { error } = await supabase.from("wellbeing_signatures").insert({
      tenant_id: prof.tenant_id,
      subject_type: data.subject_type,
      subject_id: data.subject_id,
      content_hash: data.content_hash,
      signature_image: data.signature_image ?? null,
      signer_id: userId,
      signer_name: prof.full_name ?? "Profesional",
      signer_role: data.signer_role,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listSignatures = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        subject_type: z.enum(["referral", "log", "report"]),
        subject_id: z.string().uuid(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("wellbeing_signatures")
      .select("id,signer_name,signer_role,signed_at,content_hash,signature_image")
      .eq("subject_type", data.subject_type)
      .eq("subject_id", data.subject_id)
      .order("signed_at", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });
