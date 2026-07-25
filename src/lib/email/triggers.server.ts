// Server-only functions that build email payloads for domain events and enqueue them.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { enqueueEmailForUser } from "./send.server";
import {
  tplInvoiceIssued, tplPaymentRecorded, tplGradePublished,
  tplAnnouncement, tplNewMessage, tplWellbeingUpdate,
} from "./templates.server";

async function getTenantBrand(tenantId: string) {
  const { data } = await supabaseAdmin.from("tenants")
    .select("name, logo_url, contact_email, address").eq("id", tenantId).maybeSingle();
  return { name: data?.name ?? "Class Center", logo_url: data?.logo_url, contact_email: data?.contact_email, address: data?.address };
}

async function recipientsForStudent(studentId: string): Promise<string[]> {
  const set = new Set<string>([studentId]);
  const { data: links } = await supabaseAdmin
    .from("parent_links").select("parent_id").eq("student_id", studentId);
  (links ?? []).forEach((l: any) => set.add(l.parent_id));
  return Array.from(set);
}

export async function enqueueInvoiceEmail(invoiceId: string) {
  const { data: inv } = await supabaseAdmin.from("invoices")
    .select("id, tenant_id, student_id, number, ncf, total, currency, due_date").eq("id", invoiceId).maybeSingle();
  if (!inv) return;
  const brand = await getTenantBrand(inv.tenant_id);
  const { data: prof } = await supabaseAdmin.from("profiles").select("full_name").eq("id", inv.student_id).maybeSingle();
  const tpl = tplInvoiceIssued(brand, {
    number: inv.number, ncf: inv.ncf, total: Number(inv.total), currency: inv.currency,
    due_date: inv.due_date, student_name: prof?.full_name ?? "el/la estudiante",
  });
  for (const uid of await recipientsForStudent(inv.student_id)) {
    await enqueueEmailForUser({
      userId: uid, tenantId: inv.tenant_id, kind: "finance",
      subject: tpl.subject, html: tpl.html, idempotencyKey: `invoice:${invoiceId}:${uid}`,
    });
  }
}

export async function enqueuePaymentEmail(invoiceId: string, amount: number) {
  const { data: inv } = await supabaseAdmin.from("invoices")
    .select("id, tenant_id, student_id, number, currency").eq("id", invoiceId).maybeSingle();
  if (!inv) return;
  const brand = await getTenantBrand(inv.tenant_id);
  const { data: prof } = await supabaseAdmin.from("profiles").select("full_name").eq("id", inv.student_id).maybeSingle();
  const tpl = tplPaymentRecorded(brand, {
    number: inv.number, amount, currency: inv.currency, student_name: prof?.full_name ?? "el/la estudiante",
  });
  for (const uid of await recipientsForStudent(inv.student_id)) {
    await enqueueEmailForUser({
      userId: uid, tenantId: inv.tenant_id, kind: "finance",
      subject: tpl.subject, html: tpl.html, idempotencyKey: `payment:${invoiceId}:${amount}:${uid}`,
    });
  }
}

export async function enqueueGradeEmail(input: {
  tenantId: string; studentId: string; assignmentId: string; subjectName: string;
  assignmentTitle: string; score: number; maxScore: number;
}) {
  const brand = await getTenantBrand(input.tenantId);
  const { data: prof } = await supabaseAdmin.from("profiles").select("full_name").eq("id", input.studentId).maybeSingle();
  const tpl = tplGradePublished(brand, {
    subject_name: input.subjectName, assignment: input.assignmentTitle,
    score: input.score, max_score: input.maxScore, student_name: prof?.full_name ?? "el/la estudiante",
  });
  for (const uid of await recipientsForStudent(input.studentId)) {
    await enqueueEmailForUser({
      userId: uid, tenantId: input.tenantId, kind: "academic",
      subject: tpl.subject, html: tpl.html, idempotencyKey: `grade:${input.assignmentId}:${input.studentId}:${uid}`,
    });
  }
}

export async function enqueueAnnouncementEmail(input: {
  announcementId: string; tenantId: string; title: string; body: string; audienceRoles: string[] | null;
}) {
  const brand = await getTenantBrand(input.tenantId);
  const tpl = tplAnnouncement(brand, { title: input.title, body: input.body });
  let userIds: string[] = [];
  if (!input.audienceRoles || input.audienceRoles.length === 0) {
    const { data } = await supabaseAdmin.from("profiles").select("id").eq("tenant_id", input.tenantId);
    userIds = (data ?? []).map((p: any) => p.id);
  } else {
    const { data } = await supabaseAdmin.from("user_roles").select("user_id")
      .eq("tenant_id", input.tenantId).in("role", input.audienceRoles as any);

    userIds = Array.from(new Set((data ?? []).map((r: any) => r.user_id)));
  }
  for (const uid of userIds) {
    await enqueueEmailForUser({
      userId: uid, tenantId: input.tenantId, kind: "communication",
      subject: tpl.subject, html: tpl.html, idempotencyKey: `ann:${input.announcementId}:${uid}`,
    });
  }
}

export async function enqueueMessageEmail(input: {
  messageId: string; tenantId: string; recipientId: string; senderId: string; subject: string | null;
}) {
  const brand = await getTenantBrand(input.tenantId);
  const { data: sender } = await supabaseAdmin.from("profiles").select("full_name").eq("id", input.senderId).maybeSingle();
  const tpl = tplNewMessage(brand, { from_name: sender?.full_name ?? "un usuario", subject: input.subject ?? "" });
  await enqueueEmailForUser({
    userId: input.recipientId, tenantId: input.tenantId, kind: "communication",
    subject: tpl.subject, html: tpl.html, idempotencyKey: `msg:${input.messageId}`,
  });
}

export async function enqueueWellbeingEmail(input: {
  referralId: string; tenantId: string; studentId: string;
}) {
  const brand = await getTenantBrand(input.tenantId);
  const tpl = tplWellbeingUpdate(brand);
  for (const uid of await recipientsForStudent(input.studentId)) {
    await enqueueEmailForUser({
      userId: uid, tenantId: input.tenantId, kind: "wellbeing",
      subject: tpl.subject, html: tpl.html, idempotencyKey: `wb:${input.referralId}:${uid}`,
    });
  }
}
