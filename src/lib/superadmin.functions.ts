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
      .select("id,name,slug,tagline,contact_email,contact_phone,address,primary_color,accent_color,logo_url,hero_image_url,is_active,archived_at,created_at")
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

export const setTenantArchived = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), archived: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: any = data.archived
      ? { archived_at: new Date().toISOString(), is_active: false }
      : { archived_at: null };
    const { error } = await supabaseAdmin.from("tenants").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const ALLOWED_LOGO = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
const ALLOWED_HERO = ["image/png", "image/jpeg", "image/webp"];
const MAX_LOGO = 1 * 1024 * 1024;       // 1 MB
const MAX_HERO = 3 * 1024 * 1024;       // 3 MB
const SIGNED_TTL = 60 * 60 * 24 * 365 * 10; // 10 years

const uploadSchema = z.object({
  tenant_id: z.string().uuid(),
  kind: z.enum(["logo", "hero"]),
  filename: z.string().trim().min(1).max(120),
  content_type: z.string().trim().min(1).max(100),
  data_base64: z.string().min(1), // raw base64 (no data: prefix)
});

export const uploadTenantAsset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => uploadSchema.parse(d))
  .handler(async ({ data, context }) => {
    await requireSuperAdmin(context);

    const allowed = data.kind === "logo" ? ALLOWED_LOGO : ALLOWED_HERO;
    const max = data.kind === "logo" ? MAX_LOGO : MAX_HERO;
    if (!allowed.includes(data.content_type)) {
      throw new Error(`Formato no permitido. Usa: ${allowed.join(", ")}`);
    }

    const bytes = Buffer.from(data.data_base64, "base64");
    if (bytes.length === 0) throw new Error("Archivo vacío");
    if (bytes.length > max) {
      throw new Error(`Archivo supera el máximo de ${Math.round(max / 1024 / 1024)} MB`);
    }

    const ext = (data.filename.match(/\.[a-zA-Z0-9]{2,5}$/)?.[0] ?? "").toLowerCase()
      || (data.content_type === "image/svg+xml" ? ".svg"
        : data.content_type === "image/png" ? ".png"
        : data.content_type === "image/webp" ? ".webp" : ".jpg");
    const path = `${data.tenant_id}/${data.kind}-${Date.now()}${ext}`;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const up = await supabaseAdmin.storage.from("tenant-assets").upload(path, bytes, {
      contentType: data.content_type, upsert: false,
    });
    if (up.error) throw new Error(up.error.message);

    const signed = await supabaseAdmin.storage.from("tenant-assets").createSignedUrl(path, SIGNED_TTL);
    if (signed.error || !signed.data?.signedUrl) throw new Error(signed.error?.message ?? "No se generó URL");

    const update: Record<string, string> = {};
    update[data.kind === "logo" ? "logo_url" : "hero_image_url"] = signed.data.signedUrl;
    const { error: updErr } = await supabaseAdmin
      .from("tenants")
      .update(update as any)
      .eq("id", data.tenant_id);
    if (updErr) throw new Error(updErr.message);

    return { ok: true, url: signed.data.signedUrl, path };
  });
