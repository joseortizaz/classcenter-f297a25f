import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const roleEnum = z.enum(["super_admin", "admin", "secretary", "psychologist", "teacher", "parent", "student"]);

async function requireAdmin(ctx: { supabase: any; userId: string }) {
  const { data: prof, error } = await ctx.supabase
    .from("profiles").select("tenant_id").eq("id", ctx.userId).maybeSingle();
  if (error || !prof?.tenant_id) throw new Error("Sin colegio asignado");
  const { data: ok } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId, _tenant_id: prof.tenant_id, _role: "admin",
  });
  if (!ok) throw new Error("No autorizado");
  return prof.tenant_id as string;
}

// ===== Users + roles =====
export const listTenantUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await requireAdmin(context);
    const { data: profiles, error } = await context.supabase
      .from("profiles")
      .select("id, full_name, phone")
      .eq("tenant_id", tenantId)
      .order("full_name");
    if (error) throw new Error(error.message);
    const ids = (profiles ?? []).map((p: any) => p.id);
    const { data: roles } = await context.supabase
      .from("user_roles")
      .select("user_id, role")
      .eq("tenant_id", tenantId)
      .in("user_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
    const emailById = new Map(list.users.map((u) => [u.id, u.email ?? ""]));
    return (profiles ?? []).map((p: any) => ({
      id: p.id,
      full_name: p.full_name,
      email: emailById.get(p.id) ?? "",
      roles: (roles ?? []).filter((r: any) => r.user_id === p.id).map((r: any) => r.role),
    }));
  });

const createUserSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128),
  full_name: z.string().trim().min(1).max(150),
  role: roleEnum,
});

export const createTenantUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => createUserSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const created = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (created.error) throw new Error(created.error.message);
    const uid = created.data.user!.id;
    // Profile is created by trigger; set tenant
    const { error: pErr } = await supabaseAdmin
      .from("profiles")
      .upsert({ id: uid, tenant_id: tenantId, full_name: data.full_name });
    if (pErr) throw new Error(pErr.message);
    const { error: rErr } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: uid, tenant_id: tenantId, role: data.role }, { onConflict: "user_id,tenant_id,role" });
    if (rErr) throw new Error(rErr.message);
    return { ok: true, id: uid };
  });

export const assignRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ user_id: z.string().uuid(), role: roleEnum }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { error } = await context.supabase
      .from("user_roles")
      .upsert({ user_id: data.user_id, tenant_id: tenantId, role: data.role }, { onConflict: "user_id,tenant_id,role" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const revokeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ user_id: z.string().uuid(), role: roleEnum }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { error } = await context.supabase
      .from("user_roles")
      .delete()
      .eq("user_id", data.user_id)
      .eq("tenant_id", tenantId)
      .eq("role", data.role);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ===== Content quick CMS =====
export const listContentSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await requireAdmin(context);
    const [news, ann, off, contact] = await Promise.all([
      context.supabase.from("news").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
      context.supabase.from("announcements").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
      context.supabase.from("academic_offerings").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
      context.supabase.from("contact_requests").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId),
    ]);
    return {
      news: news.count ?? 0,
      announcements: ann.count ?? 0,
      offerings: off.count ?? 0,
      contact_requests: contact.count ?? 0,
    };
  });

export const listContactRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { data, error } = await context.supabase
      .from("contact_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const announcementSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().max(2000).optional().or(z.literal("")),
  urgency: z.enum(["info", "importante", "urgente"]).default("info"),
});

export const createAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => announcementSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { error } = await context.supabase.from("announcements").insert({
      tenant_id: tenantId,
      title: data.title,
      body: data.body || null,
      urgency: data.urgency,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
