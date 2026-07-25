import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const roleEnum = z.enum(["super_admin", "admin", "secretary", "psychologist", "teacher", "parent", "student"]);

async function requireAdmin(ctx: { supabase: any; userId: string }) {
  const { data: prof } = await ctx.supabase
    .from("profiles").select("tenant_id").eq("id", ctx.userId).maybeSingle();
  if (!prof?.tenant_id) throw new Error("Sin colegio asignado");
  const { data: ok } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId, _tenant_id: prof.tenant_id, _role: "admin",
  });
  if (!ok) throw new Error("No autorizado");
  return prof.tenant_id as string;
}

// ====================== CALENDARIO ACADÉMICO UNIFICADO ======================

export const getAcademicCalendar = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await requireAdmin(context);
    const [periods, events, assignments] = await Promise.all([
      context.supabase.from("academic_periods")
        .select("id, name, start_date, end_date, is_active")
        .eq("tenant_id", tenantId).order("start_date", { ascending: false }),
      context.supabase.from("tenant_events")
        .select("id, title, starts_at, ends_at, location, category, is_published")
        .eq("tenant_id", tenantId).order("starts_at", { ascending: true }),
      context.supabase.from("assignments")
        .select("id, title, due_date, class_id, classes:classes(name, subjects:subjects(name))")
        .eq("tenant_id", tenantId).not("due_date", "is", null)
        .order("due_date", { ascending: true }).limit(200),
    ]);
    return {
      periods: periods.data ?? [],
      events: events.data ?? [],
      assignments: (assignments.data ?? []).map((a: any) => ({
        id: a.id,
        title: a.title,
        due_date: a.due_date,
        class_id: a.class_id,
        class_name: a.classes?.name ?? null,
        subject_name: a.classes?.subjects?.name ?? null,
      })),
    };
  });

const periodSchema = z.object({
  name: z.string().trim().min(1).max(120),
  start_date: z.string().min(8),
  end_date: z.string().min(8),
  is_active: z.boolean().optional().default(false),
});

export const createAcademicPeriod = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => periodSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { error } = await context.supabase.from("academic_periods").insert({
      tenant_id: tenantId, name: data.name,
      start_date: data.start_date, end_date: data.end_date,
      is_active: data.is_active,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteAcademicPeriod = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { error } = await context.supabase.from("academic_periods")
      .delete().eq("id", data.id).eq("tenant_id", tenantId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const eventSchema = z.object({
  title: z.string().trim().min(1).max(200),
  starts_at: z.string().min(8),
  ends_at: z.string().min(8).optional().or(z.literal("")),
  location: z.string().trim().max(200).optional().or(z.literal("")),
  category: z.string().trim().max(50).optional().or(z.literal("")),
  is_published: z.boolean().optional().default(true),
});

export const createTenantEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => eventSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { error } = await context.supabase.from("tenant_events").insert({
      tenant_id: tenantId, title: data.title,
      starts_at: data.starts_at,
      ends_at: data.ends_at || null,
      location: data.location || null,
      category: data.category || null,
      is_published: data.is_published,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteTenantEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { error } = await context.supabase.from("tenant_events")
      .delete().eq("id", data.id).eq("tenant_id", tenantId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ====================== COMUNICADOS MASIVOS ======================

export const listAnnouncements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await requireAdmin(context);
    const { data, error } = await context.supabase
      .from("announcements")
      .select("id, title, body, urgency, audience_roles, expires_at, created_at")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const massAnnouncementSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().max(2000).optional().or(z.literal("")),
  urgency: z.enum(["info", "importante", "urgente"]).default("info"),
  audience_roles: z.array(roleEnum).optional().default([]),
  expires_at: z.string().optional().or(z.literal("")),
});

export const createMassAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => massAnnouncementSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { data: inserted, error } = await context.supabase.from("announcements").insert({
      tenant_id: tenantId,
      title: data.title,
      body: data.body || null,
      urgency: data.urgency,
      audience_roles: data.audience_roles && data.audience_roles.length ? data.audience_roles : null,
      expires_at: data.expires_at || null,
    }).select("id").single();
    if (error) throw new Error(error.message);

    try {
      const { enqueueAnnouncementEmail } = await import("@/lib/email/triggers.server");
      await enqueueAnnouncementEmail({
        announcementId: inserted.id, tenantId, title: data.title, body: data.body ?? "",
        audienceRoles: (data.audience_roles && data.audience_roles.length ? data.audience_roles : null) as any,
      });
    } catch (e) { console.error("enqueueAnnouncementEmail failed", e); }

    return { ok: true };
  });


export const deleteAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { error } = await context.supabase.from("announcements")
      .delete().eq("id", data.id).eq("tenant_id", tenantId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ====================== PLANTILLA BOLETÍN ======================

const templateSchema = z.object({
  header_title: z.string().trim().max(200).optional().or(z.literal("")),
  header_subtitle: z.string().trim().max(200).optional().or(z.literal("")),
  logo_url: z.string().trim().max(500).optional().or(z.literal("")),
  scale_min: z.coerce.number().min(0).max(1000),
  scale_max: z.coerce.number().min(1).max(1000),
  passing_score: z.coerce.number().min(0).max(1000),
  show_attendance: z.boolean(),
  show_conduct: z.boolean(),
  show_observations: z.boolean(),
  footer_text: z.string().trim().max(500).optional().or(z.literal("")),
  signatures: z.array(z.object({
    label: z.string().trim().min(1).max(100),
    name: z.string().trim().max(150).optional().or(z.literal("")),
  })).max(6).default([]),
  grade_bands: z.array(z.object({
    label: z.string().trim().min(1).max(30),
    min: z.coerce.number(),
    max: z.coerce.number(),
  })).max(10).default([]),
});

export const getReportCardTemplate = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await requireAdmin(context);
    const { data, error } = await context.supabase
      .from("report_card_templates").select("*").eq("tenant_id", tenantId).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

export const saveReportCardTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => templateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const payload = {
      tenant_id: tenantId,
      header_title: data.header_title || null,
      header_subtitle: data.header_subtitle || null,
      logo_url: data.logo_url || null,
      scale_min: data.scale_min,
      scale_max: data.scale_max,
      passing_score: data.passing_score,
      show_attendance: data.show_attendance,
      show_conduct: data.show_conduct,
      show_observations: data.show_observations,
      footer_text: data.footer_text || null,
      signatures: data.signatures,
      grade_bands: data.grade_bands,
    };
    const { error } = await context.supabase
      .from("report_card_templates")
      .upsert(payload, { onConflict: "tenant_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
