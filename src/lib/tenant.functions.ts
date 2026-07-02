import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

function publicClient() {
  return createClient<Database>(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
  );
}

const slugSchema = z.object({ slug: z.string().min(1).max(60) });

function slugFromHost(host?: string | null): string {
  const normalizedHost = (host ?? "").split(":")[0].toLowerCase();
  if (
    !normalizedHost ||
    normalizedHost === "localhost" ||
    normalizedHost.endsWith(".lovable.app") ||
    normalizedHost.endsWith(".lovable.dev") ||
    normalizedHost === "classcenterdr.com" ||
    normalizedHost === "www.classcenterdr.com"
  ) {
    return "demo";
  }

  const mainDomain = ".classcenterdr.com";
  if (normalizedHost.endsWith(mainDomain)) {
    const subdomain = normalizedHost.slice(0, -mainDomain.length).replace(/^www\./, "");
    return subdomain.split(".")[0] || "demo";
  }

  return normalizedHost.split(".")[0] || "demo";
}

async function getRequestTenantSlug(explicitSlug?: string): Promise<string> {
  const requestedSlug = explicitSlug?.trim();
  if (requestedSlug) return requestedSlug;

  try {
    const { getRequestHost } = await import("@tanstack/react-start/server");
    return slugFromHost(getRequestHost({ xForwardedHost: true }));
  } catch {
    return "demo";
  }
}

export const getTenantBundle = createServerFn({ method: "GET" })
  .inputValidator((d) => slugSchema.partial().parse(d))
  .handler(async ({ data }) => {
    const supabase = publicClient();
    const slug = await getRequestTenantSlug(data.slug);
    const { data: tenant, error } = await supabase
      .from("tenants")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!tenant) return { tenant: null };

    const nowIso = new Date().toISOString();
    const [news, announcements, offerings, admissions, institutional, gallery, events, testimonials, layout] = await Promise.all([
      supabase
        .from("news")
        .select("id,title,excerpt,body,image_url,published_at")
        .eq("tenant_id", tenant.id)
        .eq("is_published", true)
        .order("published_at", { ascending: false })
        .limit(6),
      supabase
        .from("announcements")
        .select("id,title,body,urgency,expires_at,created_at")
        .eq("tenant_id", tenant.id)
        .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("academic_offerings")
        .select("id,level,name,description,age_range,display_order")
        .eq("tenant_id", tenant.id)
        .order("display_order", { ascending: true }),
      supabase
        .from("admissions_info")
        .select("*")
        .eq("tenant_id", tenant.id)
        .maybeSingle(),
      supabase
        .from("institutional")
        .select("*")
        .eq("tenant_id", tenant.id)
        .maybeSingle(),
      supabase
        .from("tenant_gallery")
        .select("id,title,caption,image_url,sort_order")
        .eq("tenant_id", tenant.id)
        .eq("is_published", true)
        .order("sort_order", { ascending: true })
        .limit(24),
      supabase
        .from("tenant_events")
        .select("id,title,description,starts_at,ends_at,location,category")
        .eq("tenant_id", tenant.id)
        .eq("is_published", true)
        .gte("starts_at", nowIso)
        .order("starts_at", { ascending: true })
        .limit(8),
      supabase
        .from("tenant_testimonials")
        .select("id,author_name,author_role,quote,avatar_url,sort_order")
        .eq("tenant_id", tenant.id)
        .eq("is_published", true)
        .order("sort_order", { ascending: true })
        .limit(12),
      supabase
        .from("tenant_landing_layout")
        .select("*")
        .eq("tenant_id", tenant.id)
        .maybeSingle(),
    ]);

    return {
      tenant,
      news: news.data ?? [],
      announcements: announcements.data ?? [],
      offerings: offerings.data ?? [],
      admissions: admissions.data ?? null,
      institutional: institutional.data ?? null,
      gallery: gallery.data ?? [],
      events: events.data ?? [],
      testimonials: testimonials.data ?? [],
      layout: layout.data ?? null,
    };
  });

export const listPublicTenants = createServerFn({ method: "GET" })
  .handler(async () => {
    const supabase = publicClient();
    const { data, error } = await supabase
      .from("tenants")
      .select("slug,name")
      .eq("is_active", true)
      .is("archived_at", null)
      .order("name", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as Array<{ slug: string; name: string }>;
  });

const contactSchema = z.object({
  tenantId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  subject: z.string().trim().max(160).optional().or(z.literal("")),
  message: z.string().trim().min(1).max(2000),
});

export const sendContactRequest = createServerFn({ method: "POST" })
  .inputValidator((d) => contactSchema.parse(d))
  .handler(async ({ data }) => {
    const supabase = publicClient();
    const { error } = await supabase.from("contact_requests").insert({
      tenant_id: data.tenantId,
      name: data.name,
      email: data.email,
      phone: data.phone || null,
      subject: data.subject || null,
      message: data.message,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
