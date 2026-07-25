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

async function requireAdmin(ctx: { supabase: any; userId: string }) {
  const tenantId = await getTenantId(ctx);
  const { data } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId, _tenant_id: tenantId, _role: "admin",
  });
  if (!data) throw new Error("Solo administradores");
  return tenantId;
}

export const getTenantFiscalConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await requireAdmin(context);
    const { data, error } = await context.supabase
      .from("tenants")
      .select("id, name, ncf_enabled, rnc, fiscal_name")
      .eq("id", tenantId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

const fiscalSchema = z.object({
  ncf_enabled: z.boolean(),
  rnc: z.string().trim().max(20).nullable().optional(),
  fiscal_name: z.string().trim().max(200).nullable().optional(),
});

export const updateTenantFiscalConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => fiscalSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    if (data.ncf_enabled && !data.rnc) {
      throw new Error("Debe indicar el RNC del colegio para habilitar NCF");
    }
    const { error } = await context.supabase
      .from("tenants")
      .update({
        ncf_enabled: data.ncf_enabled,
        rnc: data.rnc ?? null,
        fiscal_name: data.fiscal_name ?? null,
      })
      .eq("id", tenantId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listNcfSequences = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { data, error } = await context.supabase
      .from("ncf_sequences")
      .select("*")
      .order("ncf_type");
    if (error) throw new Error(error.message);
    return (data ?? []).map((s: any) => {
      const remaining = Math.max(0, s.range_to - s.next_sequence + 1);
      const low = remaining <= (s.alert_threshold ?? 50);
      const expired = s.expires_on ? new Date(s.expires_on) < new Date() : false;
      return { ...s, remaining, low_stock: low, expired };
    });
  });

const seqSchema = z.object({
  id: z.string().uuid().optional(),
  ncf_type: z.string().trim().min(2).max(4),
  prefix: z.string().trim().min(2).max(4),
  range_from: z.number().int().min(1),
  range_to: z.number().int().min(1),
  next_sequence: z.number().int().min(1),
  expires_on: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
  alert_threshold: z.number().int().min(1).default(50),
});

export const upsertNcfSequence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => seqSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    if (data.range_to < data.range_from) throw new Error("El rango final debe ser mayor o igual al inicial");
    if (data.next_sequence < data.range_from || data.next_sequence > data.range_to + 1) {
      throw new Error("La próxima secuencia debe estar dentro del rango");
    }
    const { error } = await context.supabase
      .from("ncf_sequences")
      .upsert({ ...data, tenant_id: tenantId, expires_on: data.expires_on || null });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deactivateNcfSequence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase
      .from("ncf_sequences").update({ is_active: false }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
