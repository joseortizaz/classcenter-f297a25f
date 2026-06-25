import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function getTenantId(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase
    .from("profiles").select("tenant_id").eq("id", ctx.userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.tenant_id) throw new Error("Usuario sin colegio asignado");
  return data.tenant_id as string;
}

// ============ SCHEDULE ============
export const listSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ class_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("class_schedule").select("*")
      .eq("class_id", data.class_id)
      .order("weekday").order("start_time");
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const scheduleSchema = z.object({
  id: z.string().uuid().optional(),
  class_id: z.string().uuid(),
  weekday: z.coerce.number().int().min(0).max(6),
  start_time: z.string().regex(/^\d{2}:\d{2}/),
  end_time: z.string().regex(/^\d{2}:\d{2}/),
  topic: z.string().max(200).optional().or(z.literal("")),
  room: z.string().max(80).optional().or(z.literal("")),
});

export const upsertSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => scheduleSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const { error } = await context.supabase.from("class_schedule").upsert({
      ...data,
      topic: data.topic || null,
      room: data.room || null,
      tenant_id: tenantId,
      created_by: context.userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("class_schedule").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ RUBRICS ============
export const listRubrics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ class_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rs, error } = await context.supabase
      .from("rubrics").select("*, rubric_criteria(*)")
      .eq("class_id", data.class_id)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return rs ?? [];
  });

const rubricSchema = z.object({
  id: z.string().uuid().optional(),
  class_id: z.string().uuid(),
  assignment_id: z.string().uuid().optional().or(z.literal("")),
  name: z.string().trim().min(1).max(200),
  description: z.string().max(1000).optional().or(z.literal("")),
  criteria: z.array(z.object({
    id: z.string().uuid().optional(),
    label: z.string().trim().min(1).max(200),
    description: z.string().max(500).optional().or(z.literal("")),
    max_points: z.coerce.number().min(0).max(1000),
  })).min(1),
});

export const upsertRubric = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => rubricSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const { criteria, ...head } = data;
    const payload = {
      ...head,
      assignment_id: head.assignment_id || null,
      description: head.description || null,
      tenant_id: tenantId,
      created_by: context.userId,
    };
    const { data: saved, error } = await context.supabase
      .from("rubrics").upsert(payload).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    const rubricId = saved!.id;
    // Replace criteria
    await context.supabase.from("rubric_criteria").delete().eq("rubric_id", rubricId);
    const rows = criteria.map((c, i) => ({
      rubric_id: rubricId,
      label: c.label,
      description: c.description || null,
      max_points: c.max_points,
      position: i,
    }));
    if (rows.length) {
      const { error: e2 } = await context.supabase.from("rubric_criteria").insert(rows);
      if (e2) throw new Error(e2.message);
    }
    return { ok: true, id: rubricId };
  });

export const deleteRubric = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("rubrics").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ ATTENDANCE RANGE REPORT ============
export const attendanceRangeReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    class_id: z.string().uuid(),
    start_date: z.string(),
    end_date: z.string(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: roster } = await context.supabase
      .from("enrollments").select("student_id").eq("class_id", data.class_id);
    const ids = (roster ?? []).map((r: any) => r.student_id);
    let students: { id: string; full_name: string | null }[] = [];
    if (ids.length) {
      const { data: profs } = await context.supabase
        .from("profiles").select("id, full_name").in("id", ids).order("full_name");
      students = (profs ?? []) as any;
    }
    const { data: rows, error } = await context.supabase
      .from("attendance").select("student_id, status, date")
      .eq("class_id", data.class_id)
      .gte("date", data.start_date)
      .lte("date", data.end_date);
    if (error) throw new Error(error.message);
    const byStudent = new Map<string, { present: number; absent: number; late: number; excused: number; total: number }>();
    students.forEach((s) => byStudent.set(s.id, { present: 0, absent: 0, late: 0, excused: 0, total: 0 }));
    (rows ?? []).forEach((r: any) => {
      const b = byStudent.get(r.student_id) ?? { present: 0, absent: 0, late: 0, excused: 0, total: 0 };
      (b as any)[r.status] = ((b as any)[r.status] ?? 0) + 1;
      b.total += 1;
      byStudent.set(r.student_id, b);
    });
    const allDates = Array.from(new Set((rows ?? []).map((r: any) => r.date))).sort();
    return {
      students: students.map((s) => ({
        id: s.id,
        full_name: s.full_name,
        ...byStudent.get(s.id)!,
        rate: (() => {
          const b = byStudent.get(s.id)!;
          if (!b.total) return null;
          return Math.round(((b.present + b.late) / b.total) * 100);
        })(),
      })),
      dates: allDates,
      raw: rows ?? [],
    };
  });

// ============ SUBMISSIONS ============
export const listSubmissions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ assignment_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: subs, error } = await context.supabase
      .from("assignment_submissions").select("*")
      .eq("assignment_id", data.assignment_id);
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((subs ?? []).map((s: any) => s.student_id)));
    let names = new Map<string, string>();
    if (ids.length) {
      const { data: profs } = await context.supabase
        .from("profiles").select("id, full_name").in("id", ids);
      names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name ?? "Estudiante"]));
    }
    return (subs ?? []).map((s: any) => ({ ...s, student_name: names.get(s.student_id) ?? null }));
  });

export const getMySubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ assignment_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: sub, error } = await context.supabase
      .from("assignment_submissions").select("*")
      .eq("assignment_id", data.assignment_id)
      .eq("student_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return sub ?? null;
  });

const submitSchema = z.object({
  assignment_id: z.string().uuid(),
  content: z.string().max(5000).optional().or(z.literal("")),
  external_url: z.string().max(500).optional().or(z.literal("")),
  attachment_path: z.string().optional().or(z.literal("")),
  attachment_name: z.string().optional().or(z.literal("")),
  attachment_mime: z.string().optional().or(z.literal("")),
  attachment_size: z.coerce.number().optional(),
});

export const submitAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => submitSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    // Get assignment due date to compute is_late
    const { data: a } = await context.supabase
      .from("assignments").select("due_date").eq("id", data.assignment_id).maybeSingle();
    const isLate = a?.due_date ? new Date() > new Date(a.due_date + "T23:59:59") : false;
    const { error } = await context.supabase.from("assignment_submissions").upsert({
      assignment_id: data.assignment_id,
      student_id: context.userId,
      tenant_id: tenantId,
      content: data.content || null,
      external_url: data.external_url || null,
      attachment_path: data.attachment_path || null,
      attachment_name: data.attachment_name || null,
      attachment_mime: data.attachment_mime || null,
      attachment_size: data.attachment_size || null,
      status: "submitted",
      is_late: isLate,
      submitted_at: new Date().toISOString(),
    }, { onConflict: "assignment_id,student_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getSubmissionSignedUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ path: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: signed, error } = await context.supabase.storage
      .from("class-materials").createSignedUrl(data.path, 60 * 10);
    if (error) throw new Error(error.message);
    return { url: signed!.signedUrl };
  });

// ============ QUALITATIVE COMMENTS (BOLETÍN) ============
export const listQualitativeComments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    class_id: z.string().uuid(),
    period_id: z.string().uuid(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: roster } = await context.supabase
      .from("enrollments").select("student_id").eq("class_id", data.class_id);
    const ids = (roster ?? []).map((r: any) => r.student_id);
    let students: { id: string; full_name: string | null }[] = [];
    if (ids.length) {
      const { data: profs } = await context.supabase
        .from("profiles").select("id, full_name").in("id", ids).order("full_name");
      students = (profs ?? []) as any;
    }
    const { data: comments, error } = await context.supabase
      .from("qualitative_comments").select("*")
      .eq("class_id", data.class_id).eq("period_id", data.period_id);
    if (error) throw new Error(error.message);
    const byStudent = new Map((comments ?? []).map((c: any) => [c.student_id, c]));
    return students.map((s) => ({
      student_id: s.id,
      student_name: s.full_name,
      comment: byStudent.get(s.id) ?? null,
    }));
  });

const qcSchema = z.object({
  class_id: z.string().uuid(),
  period_id: z.string().uuid(),
  student_id: z.string().uuid(),
  comment: z.string().max(2000).optional().or(z.literal("")),
  strengths: z.string().max(1000).optional().or(z.literal("")),
  areas_to_improve: z.string().max(1000).optional().or(z.literal("")),
  conduct_rating: z.string().max(60).optional().or(z.literal("")),
});

export const upsertQualitativeComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => qcSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const { error } = await context.supabase.from("qualitative_comments").upsert({
      tenant_id: tenantId,
      class_id: data.class_id,
      period_id: data.period_id,
      student_id: data.student_id,
      comment: data.comment || "",
      strengths: data.strengths || null,
      areas_to_improve: data.areas_to_improve || null,
      conduct_rating: data.conduct_rating || null,
      created_by: context.userId,
    }, { onConflict: "class_id,student_id,period_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

