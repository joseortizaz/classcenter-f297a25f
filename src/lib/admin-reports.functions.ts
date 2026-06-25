import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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

// ============ ATTENDANCE REPORT ============
export const getAttendanceReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await requireAdmin(context);
    const since = new Date(); since.setDate(since.getDate() - 60);
    const sinceIso = since.toISOString().slice(0, 10);

    const [att, profiles, classes] = await Promise.all([
      context.supabase.from("attendance")
        .select("student_id, class_id, status, date")
        .eq("tenant_id", tenantId).gte("date", sinceIso),
      context.supabase.from("profiles").select("id, full_name").eq("tenant_id", tenantId),
      context.supabase.from("classes").select("id, name").eq("tenant_id", tenantId),
    ]);
    if (att.error) throw new Error(att.error.message);

    const nameById = new Map((profiles.data ?? []).map((p: any) => [p.id, p.full_name]));
    const classById = new Map((classes.data ?? []).map((c: any) => [c.id, c.name]));

    // Per student
    const byStudent: Record<string, { total: number; present: number; late: number; absent: number; excused: number }> = {};
    const byClass: Record<string, { total: number; present: number; absent: number }> = {};
    (att.data ?? []).forEach((r: any) => {
      const s = (byStudent[r.student_id] ??= { total: 0, present: 0, late: 0, absent: 0, excused: 0 });
      s.total++;
      if (r.status === "present") s.present++;
      else if (r.status === "late") s.late++;
      else if (r.status === "excused") s.excused++;
      else s.absent++;
      const c = (byClass[r.class_id] ??= { total: 0, present: 0, absent: 0 });
      c.total++;
      if (r.status === "present" || r.status === "late") c.present++;
      else if (r.status !== "excused") c.absent++;
    });

    const students = Object.entries(byStudent).map(([id, s]) => ({
      student_id: id,
      student_name: nameById.get(id) ?? "—",
      total: s.total,
      present: s.present,
      late: s.late,
      absent: s.absent,
      excused: s.excused,
      attendance_rate: s.total ? Math.round(((s.present + s.late) / s.total) * 1000) / 10 : 0,
    })).sort((a, b) => a.attendance_rate - b.attendance_rate);

    const classesRpt = Object.entries(byClass).map(([id, c]) => ({
      class_id: id,
      class_name: classById.get(id) ?? "—",
      total: c.total,
      attendance_rate: c.total ? Math.round((c.present / c.total) * 1000) / 10 : 0,
    })).sort((a, b) => b.total - a.total);

    return { period_days: 60, students, classes: classesRpt };
  });

// ============ DELINQUENCY REPORT ============
export const getDelinquencyReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await requireAdmin(context);
    const today = new Date().toISOString().slice(0, 10);
    const [inv, profiles] = await Promise.all([
      context.supabase.from("invoices")
        .select("id, number, student_id, total, paid_amount, status, due_date, currency")
        .eq("tenant_id", tenantId).neq("status", "cancelled"),
      context.supabase.from("profiles").select("id, full_name, phone").eq("tenant_id", tenantId),
    ]);
    if (inv.error) throw new Error(inv.error.message);
    const nameById = new Map((profiles.data ?? []).map((p: any) => [p.id, p]));

    const overdue = (inv.data ?? []).filter((i: any) => i.status !== "paid" && i.due_date < today);
    const byStudent: Record<string, { count: number; balance: number; oldest: string; phone: string | null; name: string }> = {};
    overdue.forEach((i: any) => {
      const p = nameById.get(i.student_id) as any;
      const s = (byStudent[i.student_id] ??= { count: 0, balance: 0, oldest: i.due_date, phone: p?.phone ?? null, name: p?.full_name ?? "—" });
      s.count++;
      s.balance += Number(i.total) - Number(i.paid_amount);
      if (i.due_date < s.oldest) s.oldest = i.due_date;
    });

    const rows = Object.entries(byStudent).map(([id, s]) => {
      const days = Math.floor((Date.now() - new Date(s.oldest).getTime()) / 86400000);
      return { student_id: id, student_name: s.name, phone: s.phone, overdue_count: s.count, balance: Math.round(s.balance * 100) / 100, oldest_due: s.oldest, days_overdue: days };
    }).sort((a, b) => b.balance - a.balance);

    const totals = {
      students_overdue: rows.length,
      total_balance: Math.round(rows.reduce((s, r) => s + r.balance, 0) * 100) / 100,
      invoices_overdue: overdue.length,
    };
    return { totals, rows };
  });

// ============ PERFORMANCE REPORT ============
export const getPerformanceReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await requireAdmin(context);
    const [grades, assigns, classes, subjects, profiles] = await Promise.all([
      context.supabase.from("grades").select("student_id, assignment_id, score").eq("tenant_id", tenantId),
      context.supabase.from("assignments").select("id, class_id, max_score").eq("tenant_id", tenantId),
      context.supabase.from("classes").select("id, name, subject_id").eq("tenant_id", tenantId),
      context.supabase.from("subjects").select("id, name").eq("tenant_id", tenantId),
      context.supabase.from("profiles").select("id, full_name").eq("tenant_id", tenantId),
    ]);
    if (grades.error) throw new Error(grades.error.message);

    const asgById = new Map((assigns.data ?? []).map((a: any) => [a.id, a]));
    const clsById = new Map((classes.data ?? []).map((c: any) => [c.id, c]));
    const subjById = new Map((subjects.data ?? []).map((s: any) => [s.id, s.name]));
    const nameById = new Map((profiles.data ?? []).map((p: any) => [p.id, p.full_name]));

    const byClass: Record<string, { sum: number; n: number }> = {};
    const byStudent: Record<string, { sum: number; n: number }> = {};
    (grades.data ?? []).forEach((g: any) => {
      const a = asgById.get(g.assignment_id) as any;
      if (!a) return;
      const pct = Number(a.max_score) > 0 ? (Number(g.score) / Number(a.max_score)) * 100 : 0;
      const c = (byClass[a.class_id] ??= { sum: 0, n: 0 });
      c.sum += pct; c.n++;
      const s = (byStudent[g.student_id] ??= { sum: 0, n: 0 });
      s.sum += pct; s.n++;
    });

    const classesRpt = Object.entries(byClass).map(([id, v]) => {
      const cls = clsById.get(id) as any;
      return {
        class_id: id,
        class_name: cls?.name ?? "—",
        subject: cls?.subject_id ? (subjById.get(cls.subject_id) ?? "—") : "—",
        avg_pct: Math.round((v.sum / v.n) * 10) / 10,
        graded_items: v.n,
      };
    }).sort((a, b) => b.avg_pct - a.avg_pct);

    const studentsRpt = Object.entries(byStudent).map(([id, v]) => ({
      student_id: id,
      student_name: nameById.get(id) ?? "—",
      avg_pct: Math.round((v.sum / v.n) * 10) / 10,
      graded_items: v.n,
    })).sort((a, b) => a.avg_pct - b.avg_pct);

    return { classes: classesRpt, students: studentsRpt };
  });

// ============ DATA EXPORTS (CSV) ============
function csv(rows: any[][]): string {
  return rows.map(r => r.map(v => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\n");
}

export const exportDataset = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind: z.enum(["grades", "invoices", "attendance"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { supabase } = context;

    if (data.kind === "grades") {
      const [g, a, c, s, p] = await Promise.all([
        supabase.from("grades").select("student_id, assignment_id, score, comment, updated_at").eq("tenant_id", tenantId),
        supabase.from("assignments").select("id, class_id, title, max_score").eq("tenant_id", tenantId),
        supabase.from("classes").select("id, name, subject_id").eq("tenant_id", tenantId),
        supabase.from("subjects").select("id, name").eq("tenant_id", tenantId),
        supabase.from("profiles").select("id, full_name").eq("tenant_id", tenantId),
      ]);
      const aById = new Map((a.data ?? []).map((x: any) => [x.id, x]));
      const cById = new Map((c.data ?? []).map((x: any) => [x.id, x]));
      const sById = new Map((s.data ?? []).map((x: any) => [x.id, x.name]));
      const pById = new Map((p.data ?? []).map((x: any) => [x.id, x.full_name]));
      const rows: any[][] = [["Estudiante", "Clase", "Asignatura", "Tarea", "Nota", "Sobre", "Porcentaje", "Comentario", "Actualizado"]];
      (g.data ?? []).forEach((x: any) => {
        const asg = aById.get(x.assignment_id) as any;
        const cls = asg ? (cById.get(asg.class_id) as any) : null;
        const pct = asg && Number(asg.max_score) > 0 ? Math.round((Number(x.score) / Number(asg.max_score)) * 1000) / 10 : "";
        rows.push([
          pById.get(x.student_id) ?? x.student_id,
          cls?.name ?? "",
          cls?.subject_id ? (sById.get(cls.subject_id) ?? "") : "",
          asg?.title ?? "",
          x.score, asg?.max_score ?? "",
          pct, x.comment ?? "", x.updated_at,
        ]);
      });
      return { filename: `notas-${Date.now()}.csv`, csv: csv(rows) };
    }

    if (data.kind === "invoices") {
      const [inv, p] = await Promise.all([
        supabase.from("invoices").select("number, student_id, issue_date, due_date, currency, subtotal, total, paid_amount, status").eq("tenant_id", tenantId),
        supabase.from("profiles").select("id, full_name").eq("tenant_id", tenantId),
      ]);
      const pById = new Map((p.data ?? []).map((x: any) => [x.id, x.full_name]));
      const rows: any[][] = [["Número", "Estudiante", "Emisión", "Vencimiento", "Moneda", "Subtotal", "Total", "Pagado", "Saldo", "Estado"]];
      (inv.data ?? []).forEach((x: any) => {
        rows.push([
          x.number, pById.get(x.student_id) ?? x.student_id,
          x.issue_date, x.due_date, x.currency,
          x.subtotal, x.total, x.paid_amount,
          (Number(x.total) - Number(x.paid_amount)).toFixed(2),
          x.status,
        ]);
      });
      return { filename: `facturas-${Date.now()}.csv`, csv: csv(rows) };
    }

    // attendance
    const [att, c, p] = await Promise.all([
      supabase.from("attendance").select("date, student_id, class_id, status, notes").eq("tenant_id", tenantId).order("date", { ascending: false }).limit(20000),
      supabase.from("classes").select("id, name").eq("tenant_id", tenantId),
      supabase.from("profiles").select("id, full_name").eq("tenant_id", tenantId),
    ]);
    const cById = new Map((c.data ?? []).map((x: any) => [x.id, x.name]));
    const pById = new Map((p.data ?? []).map((x: any) => [x.id, x.full_name]));
    const rows: any[][] = [["Fecha", "Estudiante", "Clase", "Estado", "Notas"]];
    (att.data ?? []).forEach((x: any) => {
      rows.push([x.date, pById.get(x.student_id) ?? x.student_id, cById.get(x.class_id) ?? x.class_id, x.status, x.notes ?? ""]);
    });
    return { filename: `asistencia-${Date.now()}.csv`, csv: csv(rows) };
  });

// ============ BULK IMPORT STUDENTS ============
const importRowSchema = z.object({
  email: z.string().trim().email().max(255),
  full_name: z.string().trim().min(1).max(150),
  password: z.string().min(8).max(128).optional(),
  phone: z.string().trim().max(40).optional().nullable(),
  class_name: z.string().trim().max(150).optional().nullable(),
  parent_email: z.string().trim().email().max(255).optional().or(z.literal("")),
});

export const bulkImportStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ rows: z.array(importRowSchema).min(1).max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await requireAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Load classes by name for enrollment
    const { data: classes } = await supabaseAdmin
      .from("classes").select("id, name").eq("tenant_id", tenantId);
    const classByName = new Map(((classes ?? []) as any[]).map((c) => [c.name.toLowerCase(), c.id]));

    // Cache existing users (1 page = up to 200)
    const { data: existing } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const idByEmail = new Map((existing?.users ?? []).map((u) => [(u.email ?? "").toLowerCase(), u.id]));

    const results: { email: string; status: "created" | "exists" | "error"; message?: string; enrolled?: boolean; linked_parent?: boolean }[] = [];

    for (const row of data.rows) {
      try {
        const email = row.email.toLowerCase();
        let uid = idByEmail.get(email);
        let createdNow = false;
        if (!uid) {
          const password = row.password ?? `Cc-${Math.random().toString(36).slice(2, 10)}!`;
          const created = await supabaseAdmin.auth.admin.createUser({
            email, password, email_confirm: true,
            user_metadata: { full_name: row.full_name },
          });
          if (created.error) throw new Error(created.error.message);
          uid = created.data.user!.id;
          idByEmail.set(email, uid);
          createdNow = true;
        }

        await supabaseAdmin.from("profiles").upsert({
          id: uid!, tenant_id: tenantId, full_name: row.full_name, phone: row.phone ?? null,
        });
        await supabaseAdmin.from("user_roles").upsert(
          { user_id: uid!, tenant_id: tenantId, role: "student" },
          { onConflict: "user_id,tenant_id,role" },
        );

        let enrolled = false;
        if (row.class_name) {
          const classId = classByName.get(row.class_name.toLowerCase());
          if (classId) {
            const ins = await supabaseAdmin.from("enrollments")
              .upsert({ tenant_id: tenantId, class_id: classId, student_id: uid! }, { onConflict: "class_id,student_id" });
            if (!ins.error) enrolled = true;
          }
        }

        let linkedParent = false;
        if (row.parent_email) {
          const parentId = idByEmail.get(row.parent_email.toLowerCase());
          if (parentId) {
            await supabaseAdmin.from("parent_links")
              .upsert({ tenant_id: tenantId, parent_id: parentId, student_id: uid! }, { onConflict: "parent_id,student_id" });
            linkedParent = true;
          }
        }

        results.push({ email, status: createdNow ? "created" : "exists", enrolled, linked_parent: linkedParent });
      } catch (e: any) {
        results.push({ email: row.email, status: "error", message: e.message });
      }
    }

    // Audit
    try {
      const { data: u } = await supabaseAdmin.auth.admin.getUserById(context.userId);
      await supabaseAdmin.from("audit_logs").insert({
        actor_id: context.userId, actor_email: u?.user?.email ?? null,
        tenant_id: tenantId, action: "bulk_import_students",
        entity: "students", entity_id: null,
        metadata: { total: data.rows.length, created: results.filter(r => r.status === "created").length },
      });
    } catch { /* ignore */ }

    return {
      created: results.filter(r => r.status === "created").length,
      existing: results.filter(r => r.status === "exists").length,
      errors: results.filter(r => r.status === "error").length,
      results,
    };
  });
