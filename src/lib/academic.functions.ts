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

async function isAdmin(ctx: { supabase: any; userId: string }, tenantId: string) {
  const { data } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId, _tenant_id: tenantId, _role: "admin",
  });
  return !!data;
}

// ============ Identity ============
export const getMyRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await getTenantId(context);
    const { data, error } = await context.supabase
      .from("user_roles").select("role").eq("user_id", context.userId).eq("tenant_id", tenantId);
    if (error) throw new Error(error.message);
    return { tenantId, roles: (data ?? []).map((r: any) => r.role as string) };
  });

// ============ Periods ============
export const listPeriods = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("academic_periods").select("*").order("start_date", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const periodSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  start_date: z.string().min(1),
  end_date: z.string().min(1),
  is_active: z.boolean().default(false),
});

export const upsertPeriod = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => periodSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    if (!(await isAdmin(context, tenantId))) throw new Error("No autorizado");
    if (data.is_active) {
      await context.supabase.from("academic_periods").update({ is_active: false }).eq("tenant_id", tenantId);
    }
    const payload = { ...data, tenant_id: tenantId };
    const { error } = await context.supabase.from("academic_periods").upsert(payload);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ Subjects ============
export const listSubjects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("subjects").select("*").order("name");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const subjectSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().max(20).optional().or(z.literal("")),
  description: z.string().trim().max(500).optional().or(z.literal("")),
});

export const upsertSubject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => subjectSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    if (!(await isAdmin(context, tenantId))) throw new Error("No autorizado");
    const { error } = await context.supabase.from("subjects").upsert({
      ...data,
      code: data.code || null,
      description: data.description || null,
      tenant_id: tenantId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ Classes ============
export const listClasses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("classes")
      .select("id, name, grade_level, section, subject_id, period_id, teacher_id, subjects(name,code), academic_periods(name,is_active)")
      .order("grade_level");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

const classSchema = z.object({
  id: z.string().uuid().optional(),
  subject_id: z.string().uuid(),
  period_id: z.string().uuid(),
  teacher_id: z.string().uuid().optional().or(z.literal("")),
  grade_level: z.string().trim().min(1).max(50),
  section: z.string().trim().max(20).optional().or(z.literal("")),
  name: z.string().trim().min(1).max(150),
});

export const upsertClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => classSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    if (!(await isAdmin(context, tenantId))) throw new Error("No autorizado");
    const { error } = await context.supabase.from("classes").upsert({
      ...data,
      teacher_id: data.teacher_id || null,
      section: data.section || null,
      tenant_id: tenantId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// teachers see only their own classes (RLS allows admins to read all; here we filter by teacher)
export const listMyClasses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("classes")
      .select("id, name, grade_level, section, subject_id, subjects(name,code)")
      .eq("teacher_id", context.userId);
    if (error) throw new Error(error.message);
    const ids = (data ?? []).map((c: any) => c.id);
    if (!ids.length) return [];
    const { data: counts } = await context.supabase
      .from("enrollments").select("class_id").in("class_id", ids);
    const tally = new Map<string, number>();
    (counts ?? []).forEach((e: any) => tally.set(e.class_id, (tally.get(e.class_id) ?? 0) + 1));
    return (data ?? []).map((c: any) => ({ ...c, student_count: tally.get(c.id) ?? 0 }));
  });

export const getClassDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ class_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: cls, error } = await context.supabase
      .from("classes")
      .select("id, name, grade_level, section, teacher_id, subjects(name,code), academic_periods(name)")
      .eq("id", data.class_id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!cls) throw new Error("Clase no encontrada");
    const { data: roster } = await context.supabase
      .from("enrollments")
      .select("student_id")
      .eq("class_id", data.class_id);
    const studentIds = (roster ?? []).map((r: any) => r.student_id);
    let students: { id: string; full_name: string | null }[] = [];
    if (studentIds.length) {
      const { data: profs } = await context.supabase
        .from("profiles").select("id, full_name").in("id", studentIds).order("full_name");
      students = (profs ?? []) as any;
    }
    return { class: cls, students };
  });

// ============ Enrollment & roster management ============
export const listTenantPeople = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ role: z.enum(["teacher", "student", "parent"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    if (!(await isAdmin(context, tenantId))) throw new Error("No autorizado");
    const { data: roleRows } = await context.supabase
      .from("user_roles").select("user_id").eq("tenant_id", tenantId).eq("role", data.role);
    const ids = (roleRows ?? []).map((r: any) => r.user_id);
    if (!ids.length) return [];
    const { data: profs } = await context.supabase
      .from("profiles").select("id, full_name").in("id", ids).order("full_name");
    return profs ?? [];
  });

export const enrollStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ class_id: z.string().uuid(), student_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    if (!(await isAdmin(context, tenantId))) throw new Error("No autorizado");
    const { error } = await context.supabase
      .from("enrollments").insert({ ...data, tenant_id: tenantId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const unenrollStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ class_id: z.string().uuid(), student_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    if (!(await isAdmin(context, tenantId))) throw new Error("No autorizado");
    const { error } = await context.supabase
      .from("enrollments").delete().eq("class_id", data.class_id).eq("student_id", data.student_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const linkParentStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    parent_id: z.string().uuid(),
    student_id: z.string().uuid(),
    relationship: z.string().max(30).optional().or(z.literal("")),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    if (!(await isAdmin(context, tenantId))) throw new Error("No autorizado");
    const { error } = await context.supabase.from("parent_links").insert({
      tenant_id: tenantId,
      parent_id: data.parent_id,
      student_id: data.student_id,
      relationship: data.relationship || null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ Assignments & grades ============
export const listAssignments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ class_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("assignments").select("*").eq("class_id", data.class_id).order("due_date", { ascending: true, nullsFirst: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const assignmentSchema = z.object({
  id: z.string().uuid().optional(),
  class_id: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  due_date: z.string().optional().or(z.literal("")),
  max_score: z.coerce.number().min(1).max(1000).default(100),
});

export const upsertAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => assignmentSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const { error } = await context.supabase.from("assignments").upsert({
      ...data,
      description: data.description || null,
      due_date: data.due_date || null,
      tenant_id: tenantId,
      created_by: context.userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listGrades = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ assignment_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("grades").select("*").eq("assignment_id", data.assignment_id);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const setGrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    assignment_id: z.string().uuid(),
    student_id: z.string().uuid(),
    score: z.coerce.number().min(0).max(1000),
    comment: z.string().max(500).optional().or(z.literal("")),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const { error } = await context.supabase.from("grades").upsert({
      assignment_id: data.assignment_id,
      student_id: data.student_id,
      score: data.score,
      comment: data.comment || null,
      tenant_id: tenantId,
      graded_by: context.userId,
    }, { onConflict: "assignment_id,student_id" });
    if (error) throw new Error(error.message);

    try {
      const { data: a } = await context.supabase
        .from("assignments").select("title, max_score, class_id").eq("id", data.assignment_id).maybeSingle();
      let subject_name = "";
      if (a?.class_id) {
        const { data: c } = await context.supabase
          .from("classes").select("subjects(name)").eq("id", a.class_id).maybeSingle();
        subject_name = (c as any)?.subjects?.name ?? "";
      }
      const { enqueueGradeEmail } = await import("@/lib/email/triggers.server");
      await enqueueGradeEmail({
        tenantId, studentId: data.student_id, assignmentId: data.assignment_id,
        subjectName: subject_name, assignmentTitle: a?.title ?? "",
        score: data.score, maxScore: Number(a?.max_score ?? 100),
      });
    } catch (e) { console.error("enqueueGradeEmail failed", e); }

    return { ok: true };
  });


// ============ Attendance ============
export const listAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ class_id: z.string().uuid(), date: z.string() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("attendance").select("*").eq("class_id", data.class_id).eq("date", data.date);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const setAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    class_id: z.string().uuid(),
    student_id: z.string().uuid(),
    date: z.string(),
    status: z.enum(["present", "absent", "late", "excused"]),
    notes: z.string().max(300).optional().or(z.literal("")),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const { error } = await context.supabase.from("attendance").upsert({
      class_id: data.class_id,
      student_id: data.student_id,
      date: data.date,
      status: data.status,
      notes: data.notes || null,
      tenant_id: tenantId,
      recorded_by: context.userId,
    }, { onConflict: "class_id,student_id,date" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============ Student / Parent views ============
export const getStudentOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ student_id: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const sid = data.student_id ?? context.userId;
    // Verify access: self, parent of, or admin (RLS will also enforce reads)
    if (sid !== context.userId) {
      const { data: link } = await context.supabase
        .from("parent_links").select("id").eq("parent_id", context.userId).eq("student_id", sid).maybeSingle();
      const tenantId = await getTenantId(context);
      const adminOk = await isAdmin(context, tenantId);
      if (!link && !adminOk) throw new Error("No autorizado");
    }
    const { data: enrolls } = await context.supabase
      .from("enrollments")
      .select("class_id, classes(id, name, grade_level, section, teacher_id, subjects(name,code))")
      .eq("student_id", sid);
    const classIds = (enrolls ?? []).map((e: any) => e.class_id);
    let assignments: any[] = [];
    let grades: any[] = [];
    let attendance: any[] = [];
    if (classIds.length) {
      const aq = await context.supabase
        .from("assignments").select("id, class_id, title, due_date, max_score")
        .in("class_id", classIds).order("due_date", { ascending: true, nullsFirst: false });
      assignments = aq.data ?? [];
      const gq = await context.supabase
        .from("grades").select("assignment_id, score, comment").eq("student_id", sid);
      grades = gq.data ?? [];
      const atq = await context.supabase
        .from("attendance").select("class_id, status, date").eq("student_id", sid);
      attendance = atq.data ?? [];
    }
    return {
      classes: (enrolls ?? []).map((e: any) => e.classes),
      assignments,
      grades,
      attendance,
    };
  });

export const getMyChildren = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: links } = await context.supabase
      .from("parent_links").select("student_id, relationship").eq("parent_id", context.userId);
    const ids = (links ?? []).map((l: any) => l.student_id);
    if (!ids.length) return [];
    const { data: profs } = await context.supabase
      .from("profiles").select("id, full_name").in("id", ids);
    return (profs ?? []).map((p: any) => ({
      ...p,
      relationship: (links ?? []).find((l: any) => l.student_id === p.id)?.relationship ?? null,
    }));
  });

// ============ Messages ============
export const listThreads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("messages")
      .select("thread_id, subject, body, sender_id, recipient_id, read_at, created_at")
      .or(`sender_id.eq.${context.userId},recipient_id.eq.${context.userId}`)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    const byThread = new Map<string, any>();
    (data ?? []).forEach((m: any) => { if (!byThread.has(m.thread_id)) byThread.set(m.thread_id, m); });
    const threads = Array.from(byThread.values());
    const otherIds = Array.from(new Set(threads.map((m: any) => m.sender_id === context.userId ? m.recipient_id : m.sender_id)));
    let names = new Map<string, string>();
    if (otherIds.length) {
      const { data: profs } = await context.supabase
        .from("profiles").select("id, full_name").in("id", otherIds);
      names = new Map((profs ?? []).map((p: any) => [p.id, p.full_name ?? "Usuario"]));
    }
    return threads.map((m: any) => ({
      thread_id: m.thread_id,
      last_subject: m.subject,
      last_body: m.body,
      last_at: m.created_at,
      other_id: m.sender_id === context.userId ? m.recipient_id : m.sender_id,
      other_name: names.get(m.sender_id === context.userId ? m.recipient_id : m.sender_id) ?? "Usuario",
      unread: !m.read_at && m.recipient_id === context.userId,
    }));
  });

export const getThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ thread_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: msgs, error } = await context.supabase
      .from("messages").select("*").eq("thread_id", data.thread_id).order("created_at");
    if (error) throw new Error(error.message);
    // Mark received messages as read
    await context.supabase.from("messages").update({ read_at: new Date().toISOString() })
      .eq("thread_id", data.thread_id).eq("recipient_id", context.userId).is("read_at", null);
    return msgs ?? [];
  });

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    recipient_id: z.string().uuid(),
    body: z.string().trim().min(1).max(4000),
    subject: z.string().trim().max(200).optional().or(z.literal("")),
    thread_id: z.string().uuid().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const threadId = data.thread_id ?? crypto.randomUUID();
    const { data: inserted, error } = await context.supabase.from("messages").insert({
      tenant_id: tenantId,
      thread_id: threadId,
      sender_id: context.userId,
      recipient_id: data.recipient_id,
      subject: data.subject || null,
      body: data.body,
    }).select("id").single();
    if (error) throw new Error(error.message);

    try {
      const { enqueueMessageEmail } = await import("@/lib/email/triggers.server");
      await enqueueMessageEmail({
        messageId: inserted.id, tenantId, recipientId: data.recipient_id,
        senderId: context.userId, subject: data.subject || null,
      });
    } catch (e) { console.error("enqueueMessageEmail failed", e); }

    return { ok: true, thread_id: threadId };
  });


export const listDirectory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const tenantId = await getTenantId(context);
    const { data: profs } = await context.supabase
      .from("profiles").select("id, full_name").eq("tenant_id", tenantId).order("full_name");
    const { data: roles } = await context.supabase
      .from("user_roles").select("user_id, role").eq("tenant_id", tenantId);
    const rolesByUser = new Map<string, string[]>();
    (roles ?? []).forEach((r: any) => {
      const arr = rolesByUser.get(r.user_id) ?? [];
      arr.push(r.role);
      rolesByUser.set(r.user_id, arr);
    });
    return (profs ?? [])
      .filter((p: any) => p.id !== context.userId)
      .map((p: any) => ({ ...p, roles: rolesByUser.get(p.id) ?? [] }));
  });

// ============ Class Materials (Aula Virtual) ============
export const listMaterials = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ class_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("class_materials")
      .select("*")
      .eq("class_id", data.class_id)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

const materialSchema = z.object({
  id: z.string().uuid().optional(),
  class_id: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  content: z.string().trim().max(20000).optional().or(z.literal("")),
  external_url: z.string().trim().url().optional().or(z.literal("")),
  attachment_path: z.string().trim().max(500).optional().or(z.literal("")),
  attachment_name: z.string().trim().max(300).optional().or(z.literal("")),
  attachment_mime: z.string().trim().max(120).optional().or(z.literal("")),
  attachment_size: z.number().int().nonnegative().optional(),
  published: z.boolean().default(true),
});

export const upsertMaterial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => materialSchema.parse(d))
  .handler(async ({ data, context }) => {
    const tenantId = await getTenantId(context);
    const payload: any = {
      ...data,
      description: data.description || null,
      content: data.content || null,
      external_url: data.external_url || null,
      attachment_path: data.attachment_path || null,
      attachment_name: data.attachment_name || null,
      attachment_mime: data.attachment_mime || null,
      tenant_id: tenantId,
      created_by: context.userId,
    };
    const { error } = await context.supabase.from("class_materials").upsert(payload);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteMaterial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    // fetch attachment path first to clean up storage
    const { data: row } = await context.supabase
      .from("class_materials").select("attachment_path").eq("id", data.id).maybeSingle();
    if (row?.attachment_path) {
      await context.supabase.storage.from("class-materials").remove([row.attachment_path]);
    }
    const { error } = await context.supabase.from("class_materials").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getMaterialSignedUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ path: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: signed, error } = await context.supabase
      .storage.from("class-materials").createSignedUrl(data.path, 60 * 60);
    if (error) throw new Error(error.message);
    return { url: signed.signedUrl };
  });
