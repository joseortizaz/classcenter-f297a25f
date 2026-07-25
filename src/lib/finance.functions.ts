import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// ============ Helpers ============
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

// ============ Fee Concepts ============
export const listFeeConcepts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("fee_concepts").select("*").order("name");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const feeSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(150),
  description: z.string().trim().max(500).optional().nullable(),
  amount: z.number().nonnegative(),
  currency: z.string().trim().min(3).max(3).default("DOP"),
  periodicity: z.enum(["one_time", "monthly", "annual"]).default("one_time"),
  is_active: z.boolean().default(true),
});

export const upsertFeeConcept = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => feeSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { error } = await context.supabase
      .from("fee_concepts").upsert({ ...data, tenant_id: tenantId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteFeeConcept = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("fee_concepts").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ Students (for admin invoice creation) ============
export const listStudents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await requireAdmin(context);
    const { data: roles, error } = await context.supabase
      .from("user_roles").select("user_id").eq("tenant_id", tenantId).eq("role", "student");
    if (error) throw new Error(error.message);
    const ids = (roles ?? []).map((r: any) => r.user_id);
    if (!ids.length) return [];
    const { data: profs } = await context.supabase
      .from("profiles").select("id, full_name").in("id", ids).order("full_name");
    return (profs ?? []).map((p: any) => ({ id: p.id, full_name: p.full_name ?? "—" }));
  });

// ============ Invoices ============
const itemSchema = z.object({
  fee_concept_id: z.string().uuid().nullable().optional(),
  description: z.string().trim().min(1).max(200),
  quantity: z.number().positive(),
  unit_amount: z.number().nonnegative(),
});

const invoiceCreateSchema = z.object({
  student_id: z.string().uuid(),
  period_id: z.string().uuid().nullable().optional(),
  issue_date: z.string().min(1),
  due_date: z.string().min(1),
  currency: z.string().trim().min(3).max(3).default("DOP"),
  notes: z.string().trim().max(500).optional().nullable(),
  ncf_type: z.string().trim().min(2).max(4).optional().nullable(),
  items: z.array(itemSchema).min(1),
});

export const createInvoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => invoiceCreateSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const subtotal = data.items.reduce((s, i) => s + i.quantity * i.unit_amount, 0);

    // Build number: INV-YYYYMM-NNNN per tenant per month
    const now = new Date();
    const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
    const { count } = await context.supabase
      .from("invoices").select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId).like("number", `INV-${ym}-%`);
    const number = `INV-${ym}-${String((count ?? 0) + 1).padStart(4, "0")}`;

    // NCF issuance (optional per tenant)
    let ncf: string | null = null;
    let ncf_type: string | null = null;
    let ncf_sequence_id: string | null = null;
    const { data: tenant } = await context.supabase
      .from("tenants").select("ncf_enabled").eq("id", tenantId).maybeSingle();
    if (tenant?.ncf_enabled) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      let chosenType = data.ncf_type;
      if (!chosenType) {
        const { data: seqs } = await supabaseAdmin
          .from("ncf_sequences").select("ncf_type").eq("tenant_id", tenantId).eq("is_active", true);
        if (!seqs || seqs.length === 0) throw new Error("No hay secuencia NCF activa. Configúrela en Finanzas → Fiscal.");
        chosenType = (seqs.find((s: any) => s.ncf_type === "B02") ?? seqs[0]).ncf_type;
      }
      const { data: ncfRow, error: ncfErr } = await supabaseAdmin
        .rpc("next_ncf", { _tenant: tenantId, _type: chosenType });
      if (ncfErr) throw new Error(ncfErr.message);
      const row = Array.isArray(ncfRow) ? ncfRow[0] : ncfRow;
      ncf = row.ncf;
      ncf_type = row.ncf_type;
      ncf_sequence_id = row.sequence_id;
    }

    const { data: inv, error } = await context.supabase
      .from("invoices").insert({
        tenant_id: tenantId,
        student_id: data.student_id,
        period_id: data.period_id ?? null,
        number,
        issue_date: data.issue_date,
        due_date: data.due_date,
        currency: data.currency,
        subtotal,
        total: subtotal,
        paid_amount: 0,
        status: "pending",
        notes: data.notes ?? null,
        ncf,
        ncf_type,
        ncf_sequence_id,
      }).select("id").single();
    if (error) throw new Error(error.message);

    const itemsPayload = data.items.map((i) => ({
      tenant_id: tenantId,
      invoice_id: inv.id,
      fee_concept_id: i.fee_concept_id ?? null,
      description: i.description,
      quantity: i.quantity,
      unit_amount: i.unit_amount,
      line_total: i.quantity * i.unit_amount,
    }));
    const { error: e2 } = await context.supabase.from("invoice_items").insert(itemsPayload);
    if (e2) throw new Error(e2.message);

    // Enqueue email (fire and forget)
    try {
      const { enqueueInvoiceEmail } = await import("@/lib/email/triggers.server");
      await enqueueInvoiceEmail(inv.id);
    } catch (e) { console.error("enqueueInvoiceEmail failed", e); }

    return { id: inv.id, number, ncf };
  });


export const listInvoices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      student_id: z.string().uuid().optional(),
      status: z.string().optional(),
    }).parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("invoices")
      .select("id, number, student_id, issue_date, due_date, currency, total, paid_amount, status, notes")
      .order("issue_date", { ascending: false });
    if (data.student_id) q = q.eq("student_id", data.student_id);
    if (data.status) q = q.eq("status", data.status);
    const { data: invs, error } = await q;
    if (error) throw new Error(error.message);

    const studentIds = Array.from(new Set((invs ?? []).map((i: any) => i.student_id)));
    const { data: profs } = studentIds.length
      ? await context.supabase.from("profiles").select("id, full_name").in("id", studentIds)
      : { data: [] as any[] };
    const nameById = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    return (invs ?? []).map((i: any) => ({ ...i, student_name: nameById.get(i.student_id) ?? "—" }));
  });

export const getInvoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: inv, error } = await context.supabase
      .from("invoices").select("*").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!inv) throw new Error("Factura no encontrada");
    const { data: items } = await context.supabase
      .from("invoice_items").select("*").eq("invoice_id", data.id);
    const { data: payments } = await context.supabase
      .from("payments").select("*").eq("invoice_id", data.id).order("paid_at", { ascending: false });
    const { data: prof } = await context.supabase
      .from("profiles").select("full_name").eq("id", inv.student_id).maybeSingle();
    const { data: tenant } = await context.supabase
      .from("tenants").select("name, fiscal_name, rnc, ncf_enabled, address, contact_phone, contact_email, logo_url").eq("id", inv.tenant_id).maybeSingle();
    return { ...inv, student_name: prof?.full_name ?? "—", items: items ?? [], payments: payments ?? [], tenant };
  });


export const cancelInvoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const { error } = await context.supabase.from("invoices")
      .update({ status: "cancelled" }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ Payments ============
const paymentSchema = z.object({
  invoice_id: z.string().uuid(),
  amount: z.number().positive(),
  method: z.enum(["cash", "transfer", "card", "check", "other"]),
  reference: z.string().trim().max(120).optional().nullable(),
  paid_at: z.string().min(1),
  receipt_path: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const recordPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => paymentSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);

    const { data: inv, error: e0 } = await context.supabase
      .from("invoices").select("id, total, paid_amount, currency, status")
      .eq("id", data.invoice_id).maybeSingle();
    if (e0) throw new Error(e0.message);
    if (!inv) throw new Error("Factura no encontrada");
    if (inv.status === "cancelled") throw new Error("La factura está cancelada");

    const { error } = await context.supabase.from("payments").insert({
      tenant_id: tenantId,
      invoice_id: data.invoice_id,
      amount: data.amount,
      currency: inv.currency,
      method: data.method,
      reference: data.reference ?? null,
      paid_at: data.paid_at,
      receipt_path: data.receipt_path ?? null,
      recorded_by: context.userId,
      notes: data.notes ?? null,
    });
    if (error) throw new Error(error.message);

    const newPaid = Number(inv.paid_amount) + data.amount;
    const newStatus = newPaid >= Number(inv.total) ? "paid" : newPaid > 0 ? "partial" : "pending";
    const { error: eu } = await context.supabase.from("invoices")
      .update({ paid_amount: newPaid, status: newStatus }).eq("id", data.invoice_id);
    if (eu) throw new Error(eu.message);

    try {
      const { enqueuePaymentEmail } = await import("@/lib/email/triggers.server");
      await enqueuePaymentEmail(data.invoice_id, data.amount);
    } catch (e) { console.error("enqueuePaymentEmail failed", e); }

    return { ok: true };
  });


// ============ Reports ============
export const getFinanceSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const { data: invs } = await context.supabase
      .from("invoices").select("total, paid_amount, status, issue_date");
    const today = new Date().toISOString().slice(0, 10);
    let totalBilled = 0, totalPaid = 0, overdue = 0, pending = 0, billedThisMonth = 0;
    const ym = today.slice(0, 7);
    (invs ?? []).forEach((i: any) => {
      if (i.status === "cancelled") return;
      totalBilled += Number(i.total);
      totalPaid += Number(i.paid_amount);
      const due = Number(i.total) - Number(i.paid_amount);
      if (i.status === "overdue" || (due > 0 && i.status !== "paid")) pending += due;
      if (String(i.issue_date).startsWith(ym)) billedThisMonth += Number(i.total);
    });
    overdue = pending;
    return { totalBilled, totalPaid, pending, overdue, billedThisMonth };
  });

// ============ Parent: my children invoices ============
export const getMyFamilyInvoices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Returns invoices for the current user (student) and any linked students (parent)
    const { data: links } = await context.supabase
      .from("parent_links").select("student_id").eq("parent_id", context.userId);
    const studentIds = new Set<string>([context.userId]);
    (links ?? []).forEach((l: any) => studentIds.add(l.student_id));

    const { data: invs, error } = await context.supabase
      .from("invoices")
      .select("id, number, student_id, issue_date, due_date, currency, total, paid_amount, status")
      .in("student_id", Array.from(studentIds))
      .order("issue_date", { ascending: false });
    if (error) throw new Error(error.message);

    const { data: profs } = studentIds.size
      ? await context.supabase.from("profiles").select("id, full_name").in("id", Array.from(studentIds))
      : { data: [] as any[] };
    const nameById = new Map((profs ?? []).map((p: any) => [p.id, p.full_name]));
    return (invs ?? []).map((i: any) => ({ ...i, student_name: nameById.get(i.student_id) ?? "—" }));
  });
