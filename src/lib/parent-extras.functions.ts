import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function profileTenant(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase
    .from("profiles").select("tenant_id, full_name").eq("id", ctx.userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.tenant_id) throw new Error("Usuario sin colegio asignado");
  return data as { tenant_id: string; full_name: string | null };
}

// =================== CONSENTS (parent view) ===================
export const listConsentsForParent = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: kids, error: kErr } = await supabase
      .from("parent_links").select("student_id").eq("parent_id", userId);
    if (kErr) throw new Error(kErr.message);
    const kidIds = (kids ?? []).map((k: any) => k.student_id);
    if (kidIds.length === 0) return [];
    const { data: kidProfiles } = await supabase
      .from("profiles").select("id,full_name").in("id", kidIds);
    const nameByKid = new Map<string, string>(
      (kidProfiles ?? []).map((p: any) => [p.id, p.full_name ?? ""])
    );

    // Find enrollments for kids (to filter by class)
    const { data: enrolls } = await supabase
      .from("enrollments").select("student_id, class_id").in("student_id", kidIds);
    const classByStudent: Record<string, string[]> = {};
    for (const e of (enrolls ?? []) as any[]) {
      classByStudent[e.student_id] ??= [];
      classByStudent[e.student_id].push(e.class_id);
    }

    // Get all active requests
    const { data: requests, error: rErr } = await supabase
      .from("consent_requests").select("*").eq("is_active", true)
      .order("created_at", { ascending: false });
    if (rErr) throw new Error(rErr.message);

    // Get existing responses for those kids
    const { data: responses } = await supabase
      .from("consent_responses").select("*")
      .in("student_id", kidIds);
    const respMap = new Map<string, any>();
    for (const r of (responses ?? []) as any[]) respMap.set(`${r.request_id}:${r.student_id}`, r);

    // Build list: per kid, requests that apply
    const out: any[] = [];
    for (const k of (kids ?? []) as any[]) {
      const sid = k.student_id;
      for (const req of (requests ?? []) as any[]) {
        if (req.class_id && !(classByStudent[sid] ?? []).includes(req.class_id)) continue;
        out.push({
          ...req,
          student_id: sid,
          student_name: nameByKid.get(sid) ?? "",
          response: respMap.get(`${req.id}:${sid}`) ?? null,
        });
      }
    }
    return out;
  });

const signSchema = z.object({
  request_id: z.string().uuid(),
  student_id: z.string().uuid(),
  decision: z.enum(["approved", "denied"]),
  signature_name: z.string().trim().min(2).max(150),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const signConsent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => signSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });
    const { data: row, error } = await supabase
      .from("consent_responses")
      .upsert({
        tenant_id: prof.tenant_id,
        request_id: data.request_id,
        student_id: data.student_id,
        parent_id: userId,
        decision: data.decision,
        signature_name: data.signature_name,
        notes: data.notes || null,
        signed_at: new Date().toISOString(),
      }, { onConflict: "request_id,student_id" })
      .select().single();
    if (error) throw new Error(error.message);
    return row;
  });

// =================== ABSENCE JUSTIFICATIONS ===================
const absenceSchema = z.object({
  id: z.string().uuid().optional(),
  student_id: z.string().uuid(),
  absence_date: z.string().min(8),
  reason: z.string().trim().min(3).max(2000),
  attachment_url: z.string().url().optional().or(z.literal("")),
});

export const listAbsenceJustifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("absence_justifications").select("*")
      .eq("parent_id", userId)
      .order("absence_date", { ascending: false });
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((data ?? []).map((r: any) => r.student_id)));
    let names = new Map<string, string>();
    if (ids.length) {
      const { data: ps } = await supabase.from("profiles").select("id,full_name").in("id", ids);
      names = new Map((ps ?? []).map((p: any) => [p.id, p.full_name ?? ""]));
    }
    return (data ?? []).map((r: any) => ({ ...r, student_name: names.get(r.student_id) ?? "" }));
  });

export const submitAbsenceJustification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => absenceSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });
    const payload = {
      tenant_id: prof.tenant_id,
      student_id: data.student_id,
      parent_id: userId,
      absence_date: data.absence_date,
      reason: data.reason,
      attachment_url: data.attachment_url || null,
    };
    if (data.id) {
      const { data: row, error } = await supabase
        .from("absence_justifications").update(payload).eq("id", data.id).select().single();
      if (error) throw new Error(error.message);
      return row;
    }
    const { data: row, error } = await supabase
      .from("absence_justifications").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const deleteAbsenceJustification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("absence_justifications").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Staff endpoint: review justification
const reviewSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["approved", "rejected"]),
  review_notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const reviewAbsenceJustification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reviewSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("absence_justifications")
      .update({
        status: data.status,
        review_notes: data.review_notes || null,
        reviewed_by: userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.id).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

// =================== APPOINTMENT REQUESTS ===================
// List teachers + psychologists available to book
export const listBookableStaff = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });
    const { data: kids } = await supabase
      .from("parent_links").select("student_id").eq("parent_id", userId);
    const kidIds = (kids ?? []).map((k: any) => k.student_id);

    // Teachers of classes where kids are enrolled
    let teacherIds: string[] = [];
    if (kidIds.length) {
      const { data: enr } = await supabase
        .from("enrollments").select("class_id").in("student_id", kidIds);
      const classIds = Array.from(new Set((enr ?? []).map((e: any) => e.class_id)));
      if (classIds.length) {
        const { data: classes } = await supabase
          .from("classes").select("teacher_id").in("id", classIds);
        teacherIds = Array.from(new Set((classes ?? []).map((c: any) => c.teacher_id).filter(Boolean)));
      }
    }

    // Psychologists in tenant
    const { data: psyRoles } = await supabase
      .from("user_roles").select("user_id").eq("tenant_id", prof.tenant_id).eq("role", "psychologist");
    const psyIds = (psyRoles ?? []).map((r: any) => r.user_id);

    const allIds = Array.from(new Set([...teacherIds, ...psyIds]));
    if (allIds.length === 0) return [];

    const { data: profiles } = await supabase
      .from("profiles").select("id,full_name").in("id", allIds);
    return (profiles ?? []).map((p: any) => ({
      id: p.id,
      full_name: p.full_name,
      role: psyIds.includes(p.id) ? "psychologist" : "teacher",
    }));
  });

const apptReqSchema = z.object({
  id: z.string().uuid().optional(),
  student_id: z.string().uuid(),
  target_user_id: z.string().uuid(),
  target_role: z.enum(["teacher", "psychologist"]),
  subject: z.string().trim().min(2).max(150),
  reason: z.string().trim().max(2000).optional().or(z.literal("")),
  modality: z.enum(["in_person", "virtual", "phone"]).default("in_person"),
  preferred_at: z.string().min(1),
  alternative_at: z.string().optional().or(z.literal("")),
});

async function hydrateApptProfiles(supabase: any, rows: any[]) {
  const ids = new Set<string>();
  for (const r of rows) {
    if (r.student_id) ids.add(r.student_id);
    if (r.target_user_id) ids.add(r.target_user_id);
    if (r.parent_id) ids.add(r.parent_id);
  }
  if (ids.size === 0) return rows;
  const { data: ps } = await supabase.from("profiles").select("id,full_name").in("id", Array.from(ids));
  const name = new Map<string, string>((ps ?? []).map((p: any) => [p.id, p.full_name ?? ""]));
  return rows.map((r) => ({
    ...r,
    student_name: name.get(r.student_id) ?? "",
    target_name: name.get(r.target_user_id) ?? "",
    parent_name: name.get(r.parent_id) ?? "",
  }));
}

export const listAppointmentRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("appointment_requests").select("*")
      .eq("parent_id", userId)
      .order("preferred_at", { ascending: false });
    if (error) throw new Error(error.message);
    return hydrateApptProfiles(supabase, data ?? []);
  });

export const requestAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => apptReqSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const prof = await profileTenant({ supabase, userId });
    const payload = {
      tenant_id: prof.tenant_id,
      parent_id: userId,
      student_id: data.student_id,
      target_user_id: data.target_user_id,
      target_role: data.target_role,
      subject: data.subject,
      reason: data.reason || null,
      modality: data.modality,
      preferred_at: data.preferred_at,
      alternative_at: data.alternative_at || null,
    };
    if (data.id) {
      const { data: row, error } = await supabase
        .from("appointment_requests").update(payload).eq("id", data.id).select().single();
      if (error) throw new Error(error.message);
      return row;
    }
    const { data: row, error } = await supabase
      .from("appointment_requests").insert(payload).select().single();
    if (error) throw new Error(error.message);
    return row;
  });

export const cancelAppointmentRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("appointment_requests").update({ status: "cancelled" })
      .eq("id", data.id).eq("parent_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Staff: list incoming requests + respond
export const listIncomingAppointmentRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("appointment_requests")
      .select("*, student:profiles!appointment_requests_student_id_fkey(id,full_name), parent:profiles!appointment_requests_parent_id_fkey(id,full_name)")
      .eq("target_user_id", userId)
      .order("preferred_at", { ascending: true });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const respondSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["accepted", "rescheduled", "declined", "completed"]),
  confirmed_at: z.string().optional().or(z.literal("")),
  staff_notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const respondAppointmentRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => respondSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("appointment_requests")
      .update({
        status: data.status,
        confirmed_at: data.confirmed_at || null,
        staff_notes: data.staff_notes || null,
      })
      .eq("id", data.id).select().single();
    if (error) throw new Error(error.message);
    return row;
  });
