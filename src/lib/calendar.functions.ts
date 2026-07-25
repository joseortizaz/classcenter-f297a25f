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

const rangeSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
}).partial();

export const listInstitutionalEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => rangeSchema.parse(d ?? {}))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("institutional_calendar")
      .select("id,title,description,category,starts_at,ends_at,all_day,location,color,audience_roles,grade_levels,source")
      .order("starts_at", { ascending: true });
    if (data.from) q = q.gte("starts_at", data.from);
    if (data.to) q = q.lte("starts_at", data.to);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const eventSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(3000).optional().or(z.literal("")),
  category: z.enum(["feriado", "examen", "reunion", "sin_clases", "actividad", "evaluacion_docente", "otro"]),
  starts_at: z.string().min(1),
  ends_at: z.string().optional().or(z.literal("")),
  all_day: z.boolean().optional(),
  location: z.string().max(200).optional().or(z.literal("")),
  color: z.string().max(20).optional().or(z.literal("")),
  audience_roles: z.array(z.string()).optional(),
  grade_levels: z.array(z.string()).optional(),
});

export const upsertInstitutionalEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => eventSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const payload: any = {
      tenant_id: tenantId,
      title: data.title,
      description: data.description || null,
      category: data.category,
      starts_at: data.starts_at,
      ends_at: data.ends_at || null,
      all_day: !!data.all_day,
      location: data.location || null,
      color: data.color || null,
      audience_roles: data.audience_roles ?? [],
      grade_levels: data.grade_levels ?? [],
      source: "manual",
      created_by: context.userId,
    };
    if (data.id) {
      const { error } = await context.supabase.from("institutional_calendar").update(payload).eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: row, error } = await context.supabase.from("institutional_calendar").insert(payload).select("id").single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const deleteInstitutionalEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("institutional_calendar").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const seedDominicanHolidays = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ year: z.number().int().min(2020).max(2100).optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const year = data.year ?? new Date().getFullYear();
    const { data: count, error } = await supabaseAdmin.rpc("seed_official_holidays_do", { _tenant: tenantId, _year: year });
    if (error) throw new Error(error.message);
    return { inserted: count ?? 0, year };
  });

export const getUnifiedCalendar = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => rangeSchema.parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const from = data.from ?? new Date(Date.now() - 30 * 864e5).toISOString();
    const to = data.to ?? new Date(Date.now() + 120 * 864e5).toISOString();

    const [inst, events, assignments] = await Promise.all([
      context.supabase.from("institutional_calendar")
        .select("id,title,category,starts_at,ends_at,all_day,color,location")
        .gte("starts_at", from).lte("starts_at", to)
        .order("starts_at", { ascending: true }),
      context.supabase.from("tenant_events")
        .select("id,title,category,starts_at,ends_at,location")
        .eq("is_published", true).gte("starts_at", from).lte("starts_at", to),
      context.supabase.from("assignments")
        .select("id,title,due_date,class_id")
        .gte("due_date", from.slice(0, 10)).lte("due_date", to.slice(0, 10)),
    ]);

    const items: any[] = [];
    (inst.data ?? []).forEach((r: any) => items.push({
      id: `inst_${r.id}`, source: "institucional", title: r.title, category: r.category,
      starts_at: r.starts_at, ends_at: r.ends_at, all_day: r.all_day, color: r.color, location: r.location,
    }));
    (events.data ?? []).forEach((r: any) => items.push({
      id: `evt_${r.id}`, source: "evento", title: r.title, category: r.category ?? "actividad",
      starts_at: r.starts_at, ends_at: r.ends_at, location: r.location,
    }));
    (assignments.data ?? []).forEach((r: any) => items.push({
      id: `task_${r.id}`, source: "tarea", title: r.title, category: "tarea",
      starts_at: r.due_date, all_day: true, link: `/estudiante/clase/${r.class_id}`,
    }));

    return items.sort((a, b) => (a.starts_at || "").localeCompare(b.starts_at || ""));
  });

// ---------- iCal subscription tokens ----------
async function sha256Hex(input: string): Promise<string> {
  const buf = await (globalThis.crypto as Crypto).subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const getMyCalendarSubscriptionUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await getTenantId(context);
    const { data: tenant } = await context.supabase.from("tenants").select("slug").eq("id", tenantId).maybeSingle();
    if (!tenant) throw new Error("Tenant no encontrado");
    const bytes = new Uint8Array(24);
    (globalThis.crypto as Crypto).getRandomValues(bytes);
    const token = Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
    const token_hash = await sha256Hex(token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("calendar_subscription_tokens").insert({
      user_id: context.userId, tenant_id: tenantId, token_hash,
    });
    return { url: `/api/public/calendar/${tenant.slug}.ics?token=${token}`, token };
  });

export const revokeCalendarToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("calendar_subscription_tokens")
      .update({ revoked_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listMyCalendarTokens = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("calendar_subscription_tokens")
      .select("id, created_at, revoked_at").order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });
