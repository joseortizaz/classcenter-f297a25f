import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function requireSuperAdmin(ctx: { supabase: any; userId: string }) {
  const { data: ok, error } = await ctx.supabase.rpc("is_super_admin", { _user_id: ctx.userId });
  if (error) throw new Error(error.message);
  if (!ok) throw new Error("Solo super administradores");
}

const tenantBase = {
  name: z.string().trim().min(1).max(150),
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/, "Solo minúsculas, números y guiones"),
  tagline: z.string().trim().max(200).optional().nullable(),
  contact_email: z.string().trim().email().max(150).optional().nullable().or(z.literal("")),
  contact_phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  primary_color: z.string().trim().max(20).optional().nullable(),
  accent_color: z.string().trim().max(20).optional().nullable(),
  logo_url: z.string().trim().max(500).optional().nullable().or(z.literal("")),
  hero_image_url: z.string().trim().max(500).optional().nullable().or(z.literal("")),
};

export const listTenants = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: tenants, error } = await supabaseAdmin
      .from("tenants")
      .select("id,name,slug,tagline,contact_email,contact_phone,address,primary_color,accent_color,logo_url,hero_image_url,is_active,created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const ids = (tenants ?? []).map((t: any) => t.id);
    const counts: Record<string, { users: number; classes: number }> = {};
    if (ids.length) {
      const { data: profs } = await supabaseAdmin.from("profiles").select("tenant_id").in("tenant_id", ids);
      const { data: cls } = await supabaseAdmin.from("classes").select("tenant_id").in("tenant_id", ids);
      ids.forEach((id) => (counts[id] = { users: 0, classes: 0 }));
      (profs ?? []).forEach((p: any) => p.tenant_id && counts[p.tenant_id] && counts[p.tenant_id].users++);
      (cls ?? []).forEach((c: any) => c.tenant_id && counts[c.tenant_id] && counts[c.tenant_id].classes++);
    }
    return (tenants ?? []).map((t: any) => ({ ...t, _users: counts[t.id]?.users ?? 0, _classes: counts[t.id]?.classes ?? 0 }));
  });

export const createTenant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object(tenantBase).parse(d))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload: any = { ...data };
    if (payload.contact_email === "") payload.contact_email = null;
    if (payload.logo_url === "") payload.logo_url = null;
    if (payload.hero_image_url === "") payload.hero_image_url = null;
    const { data: row, error } = await supabaseAdmin.from("tenants").insert(payload).select("id").single();
    if (error) throw new Error(error.message);
    return { ok: true, id: row.id };
  });

export const updateTenant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), ...tenantBase }).parse(d))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...rest } = data as any;
    if (rest.contact_email === "") rest.contact_email = null;
    if (rest.logo_url === "") rest.logo_url = null;
    if (rest.hero_image_url === "") rest.hero_image_url = null;
    const { error } = await supabaseAdmin.from("tenants").update(rest).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setTenantActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), is_active: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("tenants").update({ is_active: data.is_active }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
