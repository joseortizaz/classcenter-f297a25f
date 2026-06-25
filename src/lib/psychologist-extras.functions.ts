import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function profileTenant(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", ctx.userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.tenant_id) throw new Error("Usuario sin colegio asignado");
  return data as { tenant_id: string };
}

// =================== TEMPLATES ===================
const itemSchema = z.object({
  id: z.string().min(1),
  text: z.string().trim().min(1),
  type: z.enum(["likert", "yesno", "scale", "text"]).default("likert"),
  options: z.array(z.object({ label: z.string(), value: z.number() })).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
});

const interpSchema = z.object({
  min: z.number(),
  max: z.number(),
  label: z.string().min(1),
  note: z.string().optional(),
});

const templateSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  category: z.string().trim().max(80).optional().or(z.literal("")),
  scoring_method: z.enum(["sum", "average", "none"]).default("sum"),
  items: z.array(itemSchema).default([]),
  interpretation: z.array(interpSchema).default([]),
  is_active: z.boolean().default(true),
});

export const listTemplates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("wellbeing_assessment_templates")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const upsertTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => templateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });
    const payload = {
      tenant_id: prof.tenant_id,
      name: data.name,
      description: data.description || null,
      category: data.category || null,
      scoring_method: data.scoring_method,
      items: data.items,
      interpretation: data.interpretation,
      is_active: data.is_active,
    };
    if (data.id) {
      const { data: row, error } = await supabase
        .from("wellbeing_assessment_templates")
        .update(payload).eq("id", data.id).select().single();
      if (error) throw new Error(error.message);
      return row;
    }
    const { data: row, error } = await supabase
      .from("wellbeing_assessment_templates")
      .insert({ ...payload, created_by: userId }).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("wellbeing_assessment_templates").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// =================== ASSESSMENT APPLICATIONS ===================
const assessSchema = z.object({
  id: z.string().uuid().optional(),
  student_id: z.string().uuid(),
  template_id: z.string().uuid(),
  applied_on: z.string().optional(),
  responses: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])).default({}),
  notes: z.string().trim().max(3000).optional().or(z.literal("")),
});

export const listStudentAssessments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ student_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("wellbeing_assessments")
      .select("*, template:wellbeing_assessment_templates(name,category,scoring_method,interpretation)")
      .eq("student_id", data.student_id)
      .order("applied_on", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const submitAssessment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => assessSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });

    const { data: tpl, error: tErr } = await supabase
      .from("wellbeing_assessment_templates")
      .select("scoring_method, interpretation, items")
      .eq("id", data.template_id).maybeSingle();
    if (tErr) throw new Error(tErr.message);
    if (!tpl) throw new Error("Plantilla no encontrada");

    // Compute score
    const numeric = Object.values(data.responses).filter((v): v is number => typeof v === "number");
    let score: number | null = null;
    if (tpl.scoring_method === "sum") score = numeric.reduce((a, b) => a + b, 0);
    else if (tpl.scoring_method === "average") score = numeric.length ? numeric.reduce((a, b) => a + b, 0) / numeric.length : 0;

    let interpretation: string | null = null;
    if (score !== null && Array.isArray(tpl.interpretation)) {
      const match = (tpl.interpretation as any[]).find((r) => score! >= r.min && score! <= r.max);
      if (match) interpretation = match.label + (match.note ? ` — ${match.note}` : "");
    }

    const payload = {
      tenant_id: prof.tenant_id,
      student_id: data.student_id,
      template_id: data.template_id,
      applied_on: data.applied_on || new Date().toISOString().slice(0, 10),
      responses: data.responses,
      score,
      interpretation,
      notes: data.notes || null,
      applied_by: userId,
    };
    if (data.id) {
      const { data: row, error } = await supabase.from("wellbeing_assessments")
        .update(payload).eq("id", data.id).select().single();
      if (error) throw new Error(error.message);
      return row;
    }
    const { data: row, error } = await supabase.from("wellbeing_assessments")
      .insert(payload).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteAssessment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("wellbeing_assessments").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// =================== AGGREGATE ANONYMOUS REPORT ===================
export const aggregateWellbeingReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      from: z.string().optional(),
      to: z.string().optional(),
    }).parse(d ?? {})
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const from = data.from || new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    const to = data.to || new Date().toISOString().slice(0, 10);

    const [students, sessions, referrals, assessments] = await Promise.all([
      supabase.from("wellbeing_students").select("id,current_risk,grade"),
      supabase.from("wellbeing_logs").select("id,session_date,risk_at_session,student_id")
        .gte("session_date", from).lte("session_date", to),
      supabase.from("wellbeing_referrals").select("id,referral_type,status,created_at")
        .gte("created_at", from),
      supabase.from("wellbeing_assessments")
        .select("id,score,applied_on,template:wellbeing_assessment_templates(name)")
        .gte("applied_on", from).lte("applied_on", to),
    ]);

    if (students.error) throw new Error(students.error.message);

    const riskCounts = { green: 0, yellow: 0, red: 0 };
    const byGrade: Record<string, { green: number; yellow: number; red: number; total: number }> = {};
    for (const s of (students.data ?? []) as any[]) {
      const r = (s.current_risk || "green") as "green" | "yellow" | "red";
      riskCounts[r]++;
      const g = s.grade || "Sin curso";
      byGrade[g] ??= { green: 0, yellow: 0, red: 0, total: 0 };
      byGrade[g][r]++;
      byGrade[g].total++;
    }

    const refByType: Record<string, number> = {};
    const refByStatus: Record<string, number> = {};
    for (const r of (referrals.data ?? []) as any[]) {
      refByType[r.referral_type] = (refByType[r.referral_type] ?? 0) + 1;
      refByStatus[r.status] = (refByStatus[r.status] ?? 0) + 1;
    }

    // Sessions per month
    const byMonth: Record<string, number> = {};
    for (const s of (sessions.data ?? []) as any[]) {
      const m = String(s.session_date).slice(0, 7);
      byMonth[m] = (byMonth[m] ?? 0) + 1;
    }

    // Assessment averages by template
    const tplStats: Record<string, { count: number; sum: number; avg: number }> = {};
    for (const a of (assessments.data ?? []) as any[]) {
      const name = a.template?.name ?? "—";
      tplStats[name] ??= { count: 0, sum: 0, avg: 0 };
      if (typeof a.score === "number") {
        tplStats[name].count++;
        tplStats[name].sum += a.score;
      }
    }
    for (const k of Object.keys(tplStats)) {
      tplStats[k].avg = tplStats[k].count ? tplStats[k].sum / tplStats[k].count : 0;
    }

    return {
      range: { from, to },
      totals: {
        students: students.data?.length ?? 0,
        sessions: sessions.data?.length ?? 0,
        referrals: referrals.data?.length ?? 0,
        assessments: assessments.data?.length ?? 0,
      },
      riskCounts,
      byGrade,
      refByType,
      refByStatus,
      sessionsByMonth: byMonth,
      assessmentsByTemplate: tplStats,
    };
  });

// =================== APPOINTMENTS / AGENDA ===================
const apptSchema = z.object({
  id: z.string().uuid().optional(),
  student_id: z.string().uuid().optional().or(z.literal("")),
  title: z.string().trim().min(1).max(150),
  scheduled_at: z.string().min(1),
  duration_minutes: z.coerce.number().int().min(5).max(480).default(45),
  location: z.string().trim().max(150).optional().or(z.literal("")),
  modality: z.enum(["in_person", "virtual", "phone"]).default("in_person"),
  status: z.enum(["scheduled", "completed", "cancelled", "no_show"]).default("scheduled"),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const listAppointments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ from: z.string().optional(), to: z.string().optional() }).parse(d ?? {})
  )
  .handler(async ({ data, context }) => {
    const from = data.from || new Date(Date.now() - 7 * 86400000).toISOString();
    const to = data.to || new Date(Date.now() + 60 * 86400000).toISOString();
    const { data: rows, error } = await context.supabase
      .from("wellbeing_appointments")
      .select("*, student:wellbeing_students(id,full_name,grade,section)")
      .gte("scheduled_at", from)
      .lte("scheduled_at", to)
      .order("scheduled_at", { ascending: true });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const upsertAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => apptSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });
    const payload = {
      tenant_id: prof.tenant_id,
      student_id: data.student_id || null,
      title: data.title,
      scheduled_at: data.scheduled_at,
      duration_minutes: data.duration_minutes,
      location: data.location || null,
      modality: data.modality,
      status: data.status,
      notes: data.notes || null,
    };
    if (data.id) {
      const { data: row, error } = await supabase.from("wellbeing_appointments")
        .update(payload).eq("id", data.id).select().single();
      if (error) throw new Error(error.message);
      return row;
    }
    const { data: row, error } = await supabase.from("wellbeing_appointments")
      .insert({ ...payload, created_by: userId }).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("wellbeing_appointments").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Lightweight student list (id + name) for selector
export const listStudentsLite = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("wellbeing_students")
      .select("id,full_name,grade,section")
      .order("full_name", { ascending: true });
    if (error) throw new Error(error.message);
    return data ?? [];
  });
