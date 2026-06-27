import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function resolveTenantId(
  ctx: { supabase: any; userId: string },
  explicitTenantId?: string,
): Promise<string> {
  // Super admin can pass an explicit tenantId; otherwise resolve from profile.
  if (explicitTenantId) {
    const { data: isSuper } = await ctx.supabase.rpc("is_super_admin", { _user_id: ctx.userId });
    if (isSuper) return explicitTenantId;
  }
  const { data: prof, error } = await ctx.supabase
    .from("profiles").select("tenant_id").eq("id", ctx.userId).maybeSingle();
  if (error || !prof?.tenant_id) throw new Error("Sin colegio asignado");
  return prof.tenant_id as string;
}

async function requireLandingAdmin(
  ctx: { supabase: any; userId: string },
  explicitTenantId?: string,
): Promise<string> {
  const tenantId = await resolveTenantId(ctx, explicitTenantId);
  const { data: isSuper } = await ctx.supabase.rpc("is_super_admin", { _user_id: ctx.userId });
  if (isSuper) return tenantId;
  const { data: ok } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId, _tenant_id: tenantId, _role: "admin",
  });
  if (!ok) throw new Error("No autorizado");
  return tenantId;
}

const tenantScope = z.object({ tenantId: z.string().uuid().optional() });

// ============ UPLOAD IMAGE ============
const uploadSchema = z.object({
  tenantId: z.string().uuid().optional(),
  filename: z.string().min(1).max(200),
  contentType: z.string().min(1).max(100),
  dataBase64: z.string().min(1).max(8_000_000), // ~6MB binary
  kind: z.enum(["gallery", "testimonial", "hero"]).default("gallery"),
});

export const uploadLandingImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => uploadSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireLandingAdmin(context, data.tenantId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const safe = data.filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
    const path = `landing/${tenantId}/${data.kind}/${Date.now()}_${safe}`;
    const bytes = Uint8Array.from(atob(data.dataBase64), (c) => c.charCodeAt(0));
    const { error: upErr } = await supabaseAdmin.storage
      .from("tenant-assets")
      .upload(path, bytes, { contentType: data.contentType, upsert: false });
    if (upErr) throw new Error(upErr.message);
    // 10-year signed URL so it works on the public landing.
    const { data: signed, error: sErr } = await supabaseAdmin.storage
      .from("tenant-assets")
      .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
    if (sErr || !signed?.signedUrl) throw new Error(sErr?.message ?? "No se pudo firmar URL");
    return { url: signed.signedUrl, path };
  });

// ============ LIST ============
export const listLandingData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => tenantScope.parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const tenantId = await requireLandingAdmin(context, data.tenantId);
    const [gallery, events, testimonials, layout] = await Promise.all([
      context.supabase.from("tenant_gallery").select("*").eq("tenant_id", tenantId).order("sort_order"),
      context.supabase.from("tenant_events").select("*").eq("tenant_id", tenantId).order("starts_at"),
      context.supabase.from("tenant_testimonials").select("*").eq("tenant_id", tenantId).order("sort_order"),
      context.supabase.from("tenant_landing_layout").select("*").eq("tenant_id", tenantId).maybeSingle(),
    ]);
    return {
      tenantId,
      gallery: gallery.data ?? [],
      events: events.data ?? [],
      testimonials: testimonials.data ?? [],
      layout: layout.data ?? null,
    };
  });

// ============ LAYOUT ============
const layoutSchema = z.object({
  tenantId: z.string().uuid().optional(),
  sections_order: z.array(z.string()).min(1),
  sections_visible: z.record(z.string(), z.boolean()),
  hero_variant: z.enum(["gradient", "image", "solid"]),
  cta_title: z.string().max(160).nullable().optional(),
  cta_body: z.string().max(600).nullable().optional(),
  cta_button_label: z.string().max(60).nullable().optional(),
  cta_button_url: z.string().max(500).nullable().optional(),
});

export const upsertLandingLayout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => layoutSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireLandingAdmin(context, data.tenantId);
    const { tenantId: _omit, ...rest } = data;
    const { error } = await context.supabase
      .from("tenant_landing_layout")
      .upsert({ tenant_id: tenantId, ...rest }, { onConflict: "tenant_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ GALLERY ============
const gallerySchema = z.object({
  tenantId: z.string().uuid().optional(),
  id: z.string().uuid().optional(),
  title: z.string().max(160).nullable().optional(),
  caption: z.string().max(600).nullable().optional(),
  image_url: z.string().url().max(1000),
  sort_order: z.number().int().default(0),
  is_published: z.boolean().default(true),
});

export const upsertGalleryItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => gallerySchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireLandingAdmin(context, data.tenantId);
    const { tenantId: _t, id, ...rest } = data;
    const payload = { tenant_id: tenantId, ...rest };
    const q = id
      ? context.supabase.from("tenant_gallery").update(payload).eq("id", id).eq("tenant_id", tenantId)
      : context.supabase.from("tenant_gallery").insert(payload);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteGalleryItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), tenantId: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireLandingAdmin(context, data.tenantId);
    const { error } = await context.supabase
      .from("tenant_gallery").delete().eq("id", data.id).eq("tenant_id", tenantId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ EVENTS ============
const eventSchema = z.object({
  tenantId: z.string().uuid().optional(),
  id: z.string().uuid().optional(),
  title: z.string().min(1).max(160),
  description: z.string().max(2000).nullable().optional(),
  starts_at: z.string(),
  ends_at: z.string().nullable().optional(),
  location: z.string().max(200).nullable().optional(),
  category: z.string().max(60).nullable().optional(),
  is_published: z.boolean().default(true),
});

export const upsertEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => eventSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireLandingAdmin(context, data.tenantId);
    const { tenantId: _t, id, ...rest } = data;
    const payload = { tenant_id: tenantId, ...rest };
    const q = id
      ? context.supabase.from("tenant_events").update(payload).eq("id", id).eq("tenant_id", tenantId)
      : context.supabase.from("tenant_events").insert(payload);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), tenantId: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireLandingAdmin(context, data.tenantId);
    const { error } = await context.supabase
      .from("tenant_events").delete().eq("id", data.id).eq("tenant_id", tenantId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ TESTIMONIALS ============
const testimonialSchema = z.object({
  tenantId: z.string().uuid().optional(),
  id: z.string().uuid().optional(),
  author_name: z.string().min(1).max(160),
  author_role: z.string().max(120).nullable().optional(),
  quote: z.string().min(1).max(2000),
  avatar_url: z.string().url().max(1000).nullable().optional(),
  sort_order: z.number().int().default(0),
  is_published: z.boolean().default(true),
});

export const upsertTestimonial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => testimonialSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireLandingAdmin(context, data.tenantId);
    const { tenantId: _t, id, ...rest } = data;
    const payload = { tenant_id: tenantId, ...rest };
    const q = id
      ? context.supabase.from("tenant_testimonials").update(payload).eq("id", id).eq("tenant_id", tenantId)
      : context.supabase.from("tenant_testimonials").insert(payload);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteTestimonial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), tenantId: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireLandingAdmin(context, data.tenantId);
    const { error } = await context.supabase
      .from("tenant_testimonials").delete().eq("id", data.id).eq("tenant_id", tenantId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
