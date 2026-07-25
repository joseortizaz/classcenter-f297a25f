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

const reasonEnum = z.enum([
  "comportamiento_agresivo",
  "desatencion",
  "dificultades_aprendizaje",
  "otro",
]);

const createSchema = z.object({
  student_id: z.string().uuid(),
  class_id: z.string().uuid().optional().or(z.literal("")),
  grade_level: z.string().max(80).optional().or(z.literal("")),
  section: z.string().max(40).optional().or(z.literal("")),
  reason: reasonEnum,
  reason_description: z.string().trim().min(5).max(2000),
  actions_taken: z.string().max(2000).optional().or(z.literal("")),
  results_obtained: z.string().max(2000).optional().or(z.literal("")),
});

export const createTeacherReferral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => createSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const { error } = await context.supabase.from("teacher_referrals").insert({
      tenant_id: tenantId,
      student_id: data.student_id,
      class_id: data.class_id || null,
      grade_level: data.grade_level || null,
      section: data.section || null,
      reason: data.reason,
      reason_description: data.reason_description,
      actions_taken: data.actions_taken || null,
      results_obtained: data.results_obtained || null,
      created_by: context.userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

async function hydrateReferrals(supabase: any, rows: any[]) {
  if (!rows.length) return [];
  const studentIds = Array.from(new Set(rows.map((r) => r.student_id)));
  const teacherIds = Array.from(new Set(rows.map((r) => r.created_by)));
  const allIds = Array.from(new Set([...studentIds, ...teacherIds]));
  const { data: profs } = await supabase
    .from("profiles").select("id, full_name").in("id", allIds);
  const nameMap = new Map((profs ?? []).map((p: any) => [p.id, p.full_name ?? null]));
  return rows.map((r) => ({
    ...r,
    student_name: nameMap.get(r.student_id) ?? "Estudiante",
    teacher_name: nameMap.get(r.created_by) ?? "Profesor",
  }));
}

export const listMyTeacherReferrals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("teacher_referrals").select("*")
      .eq("created_by", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return hydrateReferrals(context.supabase, data ?? []);
  });

export const listTenantTeacherReferrals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await getTenantId(context);
    const { data, error } = await context.supabase
      .from("teacher_referrals").select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return hydrateReferrals(context.supabase, data ?? []);
  });

const respondSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "in_review", "closed"]),
  psychologist_notes: z.string().max(3000).optional().or(z.literal("")),
});

export const respondTeacherReferral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => respondSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("teacher_referrals").update({
      status: data.status,
      psychologist_notes: data.psychologist_notes || null,
      reviewed_by: context.userId,
      reviewed_at: new Date().toISOString(),
    }).eq("id", data.id);
    if (error) throw new Error(error.message);

    try {
      const { data: ref } = await context.supabase.from("teacher_referrals")
        .select("tenant_id, student_id").eq("id", data.id).maybeSingle();
      if (ref) {
        const { enqueueWellbeingEmail } = await import("@/lib/email/triggers.server");
        await enqueueWellbeingEmail({ referralId: data.id, tenantId: ref.tenant_id, studentId: ref.student_id });
      }
    } catch (e) { console.error("enqueueWellbeingEmail failed", e); }

    return { ok: true };
  });


export const listMyClassesWithRoster = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: classes, error } = await context.supabase
      .from("classes")
      .select("id, name, grade_level, section")
      .eq("teacher_id", context.userId)
      .order("grade_level");
    if (error) throw new Error(error.message);
    const ids = (classes ?? []).map((c: any) => c.id);
    if (!ids.length) return [];
    const { data: enr } = await context.supabase
      .from("enrollments").select("class_id, student_id").in("class_id", ids);
    const studentIds = Array.from(new Set((enr ?? []).map((e: any) => e.student_id)));
    const { data: profs } = studentIds.length
      ? await context.supabase.from("profiles").select("id, full_name").in("id", studentIds)
      : { data: [] as any[] };
    const nameMap = new Map((profs ?? []).map((p: any) => [p.id, p.full_name ?? "Estudiante"]));
    const byClass = new Map<string, { id: string; full_name: string }[]>();
    (enr ?? []).forEach((e: any) => {
      const arr = byClass.get(e.class_id) ?? [];
      arr.push({ id: e.student_id, full_name: nameMap.get(e.student_id) ?? "Estudiante" });
      byClass.set(e.class_id, arr);
    });
    return (classes ?? []).map((c: any) => ({
      ...c,
      students: (byClass.get(c.id) ?? []).sort((a, b) => a.full_name.localeCompare(b.full_name)),
    }));
  });
