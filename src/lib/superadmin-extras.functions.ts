import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function requireSuperAdmin(ctx: { supabase: any; userId: string }) {
  const { data: ok, error } = await ctx.supabase.rpc("is_super_admin", { _user_id: ctx.userId });
  if (error) throw new Error(error.message);
  if (!ok) throw new Error("Solo super administradores");
}

// ===== Global metrics dashboard =====
export const getGlobalMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [tenants, profiles, roles, classes, invoices, payments, contacts, news, logs] = await Promise.all([
      supabaseAdmin.from("tenants").select("id,is_active,created_at"),
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("user_roles").select("role"),
      supabaseAdmin.from("classes").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("invoices").select("total,status,currency"),
      supabaseAdmin.from("payments").select("amount,currency"),
      supabaseAdmin.from("contact_requests").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("news").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("wellbeing_logs").select("id", { count: "exact", head: true }),
    ]);

    const tenantRows = tenants.data ?? [];
    const activeTenants = tenantRows.filter((t: any) => t.is_active).length;
    const inactiveTenants = tenantRows.length - activeTenants;

    const rolesByKind: Record<string, number> = {};
    (roles.data ?? []).forEach((r: any) => {
      rolesByKind[r.role] = (rolesByKind[r.role] ?? 0) + 1;
    });

    const invoiceRows = invoices.data ?? [];
    const totalBilled = invoiceRows.reduce((sum: number, i: any) => sum + Number(i.total ?? 0), 0);
    const pendingInvoices = invoiceRows.filter((i: any) => i.status !== "paid" && i.status !== "cancelled").length;

    const paymentRows = payments.data ?? [];
    const totalCollected = paymentRows.reduce((sum: number, p: any) => sum + Number(p.amount ?? 0), 0);

    // Tenants created in last 30 days
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const newTenants30 = tenantRows.filter((t: any) => new Date(t.created_at).getTime() >= cutoff).length;

    return {
      tenants: { total: tenantRows.length, active: activeTenants, inactive: inactiveTenants, new30: newTenants30 },
      users: { total: profiles.count ?? 0, rolesByKind },
      classes: classes.count ?? 0,
      finance: { totalBilled, totalCollected, pendingInvoices },
      contactRequests: contacts.count ?? 0,
      news: news.count ?? 0,
      wellbeingLogs: logs.count ?? 0,
    };
  });

// ===== Audit logs =====
export const listAuditLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ limit: z.number().int().min(1).max(200).optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: logs, error } = await supabaseAdmin
      .from("audit_logs")
      .select("id, actor_email, tenant_id, action, entity, entity_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(data.limit ?? 100);
    if (error) throw new Error(error.message);
    const tenantIds = Array.from(new Set((logs ?? []).map((l: any) => l.tenant_id).filter(Boolean)));
    let tenantMap = new Map<string, string>();
    if (tenantIds.length) {
      const { data: tens } = await supabaseAdmin.from("tenants").select("id,name").in("id", tenantIds);
      tenantMap = new Map((tens ?? []).map((t: any) => [t.id, t.name]));
    }
    return (logs ?? []).map((l: any) => ({ ...l, tenant_name: l.tenant_id ? tenantMap.get(l.tenant_id) ?? null : null }));
  });

export const recordAuditLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      action: z.string().trim().min(1).max(80),
      tenant_id: z.string().uuid().optional().nullable(),
      entity: z.string().trim().max(80).optional().nullable(),
      entity_id: z.string().trim().max(120).optional().nullable(),
      metadata: z.record(z.any()).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: u } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const { error } = await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      actor_email: u?.user?.email ?? null,
      tenant_id: data.tenant_id ?? null,
      action: data.action,
      entity: data.entity ?? null,
      entity_id: data.entity_id ?? null,
      metadata: data.metadata ?? {},
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ===== Landing templates =====
export const listLandingTemplates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("landing_templates")
      .select("id, name, description, preview_image_url, primary_color, accent_color, layout, is_active, created_at")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const templateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).optional().nullable(),
  primary_color: z.string().trim().max(20).optional().nullable(),
  accent_color: z.string().trim().max(20).optional().nullable(),
  preview_image_url: z.string().trim().max(500).optional().nullable(),
  layout: z.record(z.any()).optional(),
  is_active: z.boolean().optional(),
});

export const saveLandingTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid().optional() }).merge(templateSchema).parse(d))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...rest } = data as any;
    if (id) {
      const { error } = await supabaseAdmin.from("landing_templates").update(rest).eq("id", id);
      if (error) throw new Error(error.message);
      return { ok: true, id };
    }
    const { data: row, error } = await supabaseAdmin.from("landing_templates").insert(rest).select("id").single();
    if (error) throw new Error(error.message);
    return { ok: true, id: row.id };
  });

export const applyLandingTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ tenant_id: z.string().uuid(), template_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: tpl, error: tErr } = await supabaseAdmin
      .from("landing_templates").select("name, primary_color, accent_color, layout").eq("id", data.template_id).maybeSingle();
    if (tErr) throw new Error(tErr.message);
    if (!tpl) throw new Error("Plantilla no encontrada");

    const update: Record<string, any> = {};
    if (tpl.primary_color) update.primary_color = tpl.primary_color;
    if (tpl.accent_color) update.accent_color = tpl.accent_color;
    if (Object.keys(update).length) {
      const { error: uErr } = await supabaseAdmin.from("tenants").update(update as any).eq("id", data.tenant_id);
      if (uErr) throw new Error(uErr.message);
    }

    // Upsert into landing layout (sections_order + hero_variant from template)
    const layout = (tpl.layout ?? {}) as Record<string, any>;
    if (layout && Object.keys(layout).length) {
      const payload: Record<string, any> = { tenant_id: data.tenant_id };
      if (Array.isArray(layout.sections)) payload.sections_order = layout.sections;
      if (typeof layout.hero_style === "string") payload.hero_variant = layout.hero_style;
      if (Object.keys(payload).length > 1) {
        await supabaseAdmin
          .from("tenant_landing_layout")
          .upsert(payload as any, { onConflict: "tenant_id" })
          .then(() => null, () => null);
      }
    }


    const { data: u } = await supabaseAdmin.auth.admin.getUserById(context.userId);
    await supabaseAdmin.from("audit_logs").insert({
      actor_id: context.userId,
      actor_email: u?.user?.email ?? null,
      tenant_id: data.tenant_id,
      action: "apply_landing_template",
      entity: "landing_template",
      entity_id: data.template_id,
      metadata: { template_name: tpl.name },
    });

    return { ok: true };
  });
