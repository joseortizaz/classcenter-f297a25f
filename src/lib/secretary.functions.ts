import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function tenantOf(ctx: { supabase: any; userId: string }) {
  const { data, error } = await ctx.supabase
    .from("profiles").select("tenant_id, full_name").eq("id", ctx.userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.tenant_id) throw new Error("Usuario sin colegio asignado");
  return data as { tenant_id: string; full_name: string | null };
}

async function assertStaff(ctx: { supabase: any; userId: string }, tenantId: string) {
  const { data } = await ctx.supabase
    .from("user_roles").select("role").eq("user_id", ctx.userId).eq("tenant_id", tenantId);
  const roles = (data ?? []).map((r: any) => r.role);
  if (!roles.some((r: string) => ["secretary", "admin", "super_admin"].includes(r))) {
    throw new Error("Acceso restringido a Secretaría / Administración");
  }
  return roles;
}

// ============== Trámites / solicitudes ==============
export const listRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { data: rows, error } = await context.supabase
      .from("secretary_requests").select("*")
      .eq("tenant_id", tenant_id)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const userIds = Array.from(new Set(
      (rows ?? []).flatMap((r: any) => [r.student_id, r.requested_by, r.processed_by].filter(Boolean))
    ));
    let profs: any[] = [];
    if (userIds.length) {
      const { data } = await context.supabase
        .from("profiles").select("id, full_name").in("id", userIds);
      profs = data ?? [];
    }
    const nameById = new Map(profs.map((p: any) => [p.id, p.full_name ?? ""]));
    return (rows ?? []).map((r: any) => ({
      ...r,
      student_name: nameById.get(r.student_id) ?? "—",
      requester_name: nameById.get(r.requested_by) ?? "—",
      processor_name: r.processed_by ? nameById.get(r.processed_by) ?? "—" : null,
    }));
  });

export const createRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      student_id: z.string().uuid(),
      request_type: z.string().trim().min(1).max(80),
      details: z.string().trim().max(2000).optional().or(z.literal("")),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { error } = await context.supabase.from("secretary_requests").insert({
      tenant_id,
      student_id: data.student_id,
      requested_by: context.userId,
      request_type: data.request_type,
      details: data.details || null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const processRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      status: z.enum(["pending", "in_progress", "completed", "rejected"]),
      resolution_notes: z.string().max(2000).optional().or(z.literal("")),
      document_url: z.string().url().optional().or(z.literal("")),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const patch: any = {
      status: data.status,
      resolution_notes: data.resolution_notes || null,
      document_url: data.document_url || null,
    };
    if (data.status === "completed" || data.status === "rejected") {
      patch.processed_by = context.userId;
      patch.processed_at = new Date().toISOString();
    }
    const { error } = await context.supabase
      .from("secretary_requests").update(patch)
      .eq("id", data.id).eq("tenant_id", tenant_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { error } = await context.supabase
      .from("secretary_requests").delete()
      .eq("id", data.id).eq("tenant_id", tenant_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============== Directorio ==============
export const listDirectory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { data: roleRows } = await context.supabase
      .from("user_roles").select("user_id, role").eq("tenant_id", tenant_id);
    const ids = Array.from(new Set((roleRows ?? []).map((r: any) => r.user_id)));
    const { data: profs } = ids.length
      ? await context.supabase.from("profiles")
          .select("id, full_name, phone").in("id", ids).order("full_name")
      : { data: [] as any[] };
    const rolesByUser = new Map<string, string[]>();
    for (const r of (roleRows ?? []) as any[]) {
      const list = rolesByUser.get(r.user_id) ?? [];
      list.push(r.role);
      rolesByUser.set(r.user_id, list);
    }
    return (profs ?? []).map((p: any) => ({
      id: p.id, full_name: p.full_name, phone: p.phone,
      roles: rolesByUser.get(p.id) ?? [],
    }));
  });

// ============== Anuncios ==============
export const listAnnouncements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { data, error } = await context.supabase
      .from("announcements").select("*")
      .eq("tenant_id", tenant_id)
      .order("created_at", { ascending: false }).limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      title: z.string().trim().min(1).max(160),
      body: z.string().trim().max(4000).optional().or(z.literal("")),
      urgency: z.enum(["info", "importante", "urgente"]).default("info"),
      expires_at: z.string().optional().or(z.literal("")),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { error } = await context.supabase.from("announcements").insert({
      tenant_id,
      title: data.title,
      body: data.body || null,
      urgency: data.urgency,
      expires_at: data.expires_at || null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { error } = await context.supabase.from("announcements")
      .delete().eq("id", data.id).eq("tenant_id", tenant_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============== Eventos / Calendario ==============
export const listEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { data, error } = await context.supabase
      .from("tenant_events").select("*")
      .eq("tenant_id", tenant_id)
      .order("starts_at", { ascending: false }).limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const upsertEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid().optional(),
      title: z.string().trim().min(1).max(160),
      description: z.string().trim().max(2000).optional().or(z.literal("")),
      starts_at: z.string().min(1),
      ends_at: z.string().optional().or(z.literal("")),
      location: z.string().trim().max(200).optional().or(z.literal("")),
      category: z.string().trim().max(60).optional().or(z.literal("")),
      is_published: z.boolean().default(true),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const payload: any = {
      tenant_id,
      title: data.title,
      description: data.description || null,
      starts_at: data.starts_at,
      ends_at: data.ends_at || null,
      location: data.location || null,
      category: data.category || null,
      is_published: data.is_published,
    };
    if (data.id) payload.id = data.id;
    const { error } = await context.supabase.from("tenant_events").upsert(payload);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { error } = await context.supabase.from("tenant_events")
      .delete().eq("id", data.id).eq("tenant_id", tenant_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ============== Constancias / certificados ==============
export const generateCertificate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      student_id: z.string().uuid(),
      kind: z.enum(["estudios", "conducta", "notas"]),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const me = await tenantOf(context);
    await assertStaff(context, me.tenant_id);
    const { data: tenant } = await context.supabase
      .from("tenants").select("name").eq("id", me.tenant_id).maybeSingle();
    const { data: student } = await context.supabase
      .from("profiles").select("full_name").eq("id", data.student_id).maybeSingle();
    if (!student) throw new Error("Estudiante no encontrado");

    const today = new Date().toLocaleDateString("es-DO", { day: "numeric", month: "long", year: "numeric" });
    const schoolName = tenant?.name ?? "el colegio";
    const studentName = student.full_name ?? "—";

    let body = "";
    if (data.kind === "estudios") {
      body =
        `Por medio de la presente, la Secretaría Académica de ${schoolName} ` +
        `hace constar que ${studentName} se encuentra actualmente matriculado/a ` +
        `en este centro educativo durante el período académico vigente.\n\n` +
        `Se expide la presente constancia a solicitud de la parte interesada ` +
        `para los fines que estime convenientes.`;
    } else if (data.kind === "conducta") {
      body =
        `Por medio de la presente, la Secretaría Académica de ${schoolName} ` +
        `hace constar que ${studentName} ha mantenido una conducta acorde con ` +
        `el reglamento interno del centro durante su permanencia.\n\n` +
        `Se expide la presente para los fines que el interesado considere oportunos.`;
    } else {
      // Notas: agregar promedio si hay
      const { data: enrolls } = await context.supabase
        .from("enrollments").select("class_id").eq("student_id", data.student_id);
      const classIds = (enrolls ?? []).map((e: any) => e.class_id);
      let avg: number | null = null;
      if (classIds.length) {
        const { data: assigns } = await context.supabase
          .from("assignments").select("id, max_score").in("class_id", classIds);
        const aIds = (assigns ?? []).map((a: any) => a.id);
        const maxById = new Map((assigns ?? []).map((a: any) => [a.id, Number(a.max_score) || 100]));
        if (aIds.length) {
          const { data: grades } = await context.supabase
            .from("grades").select("score, assignment_id")
            .eq("student_id", data.student_id).in("assignment_id", aIds);
          const pct: number[] = [];
          for (const g of (grades ?? []) as any[]) {
            const m = maxById.get(g.assignment_id) ?? 100;
            if (m > 0) pct.push((Number(g.score) / m) * 100);
          }
          if (pct.length) avg = Math.round((pct.reduce((a, b) => a + b, 0) / pct.length) * 10) / 10;
        }
      }
      body =
        `Por medio de la presente, la Secretaría Académica de ${schoolName} ` +
        `hace constar que ${studentName} ha obtenido un promedio académico de ` +
        `${avg === null ? "—" : avg + " / 100"} en el período evaluado.\n\n` +
        `Se expide la presente constancia a solicitud de la parte interesada.`;
    }

    return {
      title: `Constancia de ${data.kind === "estudios" ? "estudios" : data.kind === "conducta" ? "buena conducta" : "calificaciones"}`,
      header: schoolName,
      date: today,
      student: studentName,
      body,
      signedBy: me.full_name ?? "Secretaría Académica",
    };
  });

// ============== Estudiantes (para selects) ==============
export const listStudents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { data: roleRows } = await context.supabase
      .from("user_roles").select("user_id").eq("tenant_id", tenant_id).eq("role", "student");
    const ids = (roleRows ?? []).map((r: any) => r.user_id);
    if (!ids.length) return [];
    const { data } = await context.supabase
      .from("profiles").select("id, full_name").in("id", ids).order("full_name");
    return data ?? [];
  });

// ============== Matrícula / Inscripciones ==============
export const listClassesForEnrollment = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { data, error } = await context.supabase
      .from("classes")
      .select("id, name, grade_level, section, subject_id, period_id")
      .eq("tenant_id", tenant_id)
      .order("grade_level").order("section").order("name");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const listParentsForLink = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { data: roleRows } = await context.supabase
      .from("user_roles").select("user_id").eq("tenant_id", tenant_id).eq("role", "parent");
    const ids = Array.from(new Set((roleRows ?? []).map((r: any) => r.user_id)));
    if (!ids.length) return [];
    const { data } = await context.supabase
      .from("profiles").select("id, full_name, phone").in("id", ids).order("full_name");
    return data ?? [];
  });

export const listStudentEnrollments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ student_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const [enrolls, links] = await Promise.all([
      context.supabase.from("enrollments")
        .select("id, class_id")
        .eq("tenant_id", tenant_id).eq("student_id", data.student_id),
      context.supabase.from("parent_links")
        .select("id, parent_id, relationship")
        .eq("tenant_id", tenant_id).eq("student_id", data.student_id),
    ]);
    const classIds = (enrolls.data ?? []).map((e: any) => e.class_id);
    const parentIds = (links.data ?? []).map((l: any) => l.parent_id);
    const [cls, prof] = await Promise.all([
      classIds.length
        ? context.supabase.from("classes")
            .select("id, name, grade_level, section").in("id", classIds)
        : Promise.resolve({ data: [] as any[] }),
      parentIds.length
        ? context.supabase.from("profiles")
            .select("id, full_name, phone").in("id", parentIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);
    const cById = new Map((cls.data ?? []).map((c: any) => [c.id, c]));
    const pById = new Map((prof.data ?? []).map((p: any) => [p.id, p]));
    return {
      enrollments: (enrolls.data ?? []).map((e: any) => ({ ...e, class: cById.get(e.class_id) })),
      parents: (links.data ?? []).map((l: any) => ({ ...l, profile: pById.get(l.parent_id) })),
    };
  });


const createStudentSchema = z.object({
  email: z.string().trim().email().max(255),
  full_name: z.string().trim().min(1).max(150),
  password: z.string().min(8).max(128).optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  class_ids: z.array(z.string().uuid()).max(20).default([]),
  parent_id: z.string().uuid().optional().or(z.literal("")),
  parent_relationship: z.string().trim().max(40).optional().or(z.literal("")),
});

export const createStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => createStudentSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const email = data.email.toLowerCase();
    const { data: existing } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const existingUser = (existing?.users ?? []).find((u) => (u.email ?? "").toLowerCase() === email);

    let uid: string;
    let generatedPassword: string | null = null;
    let created = false;

    if (existingUser) {
      // Reuse only if the same person already has the student role in this tenant.
      uid = existingUser.id;
      const { data: roles } = await supabaseAdmin
        .from("user_roles").select("role").eq("user_id", uid).eq("tenant_id", tenant_id);
      const roleList = (roles ?? []).map((r: any) => r.role);
      if (roleList.length && !roleList.includes("student")) {
        throw new Error(
          `Ese correo ya está registrado en este colegio con el rol "${roleList.join(", ")}". ` +
          `Usa un correo distinto para el estudiante.`,
        );
      }
      if (!roleList.includes("student")) {
        // Existing auth user from another tenant — safe to add student role here.
      } else {
        throw new Error("Ya existe un estudiante con ese correo en este colegio.");
      }
    } else {
      const password = data.password && data.password.length >= 8
        ? data.password
        : `Cc-${Math.random().toString(36).slice(2, 10)}!`;
      if (!data.password) generatedPassword = password;
      const res = await supabaseAdmin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { full_name: data.full_name },
      });
      if (res.error) throw new Error(res.error.message);
      uid = res.data.user!.id;
      created = true;
    }

    const { error: pErr } = await supabaseAdmin.from("profiles").upsert({
      id: uid, tenant_id, full_name: data.full_name, phone: data.phone || null,
    });
    if (pErr) throw new Error(pErr.message);

    const { error: rErr } = await supabaseAdmin.from("user_roles").upsert(
      { user_id: uid, tenant_id, role: "student" },
      { onConflict: "user_id,tenant_id,role" },
    );
    if (rErr) throw new Error(rErr.message);

    if (data.class_ids.length) {
      const rows = data.class_ids.map((cid) => ({ tenant_id, class_id: cid, student_id: uid }));
      await supabaseAdmin.from("enrollments").upsert(rows, { onConflict: "class_id,student_id" });
    }

    if (data.parent_id) {
      await supabaseAdmin.from("parent_links").upsert(
        { tenant_id, parent_id: data.parent_id, student_id: uid, relationship: data.parent_relationship || null },
        { onConflict: "parent_id,student_id" },
      );
    }

    return { ok: true, student_id: uid, created, generated_password: generatedPassword };
  });


export const enrollStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    student_id: z.string().uuid(),
    class_id: z.string().uuid(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("enrollments").upsert(
      { tenant_id, class_id: data.class_id, student_id: data.student_id },
      { onConflict: "class_id,student_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const unenrollStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ enrollment_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("enrollments")
      .delete().eq("id", data.enrollment_id).eq("tenant_id", tenant_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const linkParent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    student_id: z.string().uuid(),
    parent_id: z.string().uuid(),
    relationship: z.string().trim().max(40).optional().or(z.literal("")),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("parent_links").upsert(
      { tenant_id, parent_id: data.parent_id, student_id: data.student_id, relationship: data.relationship || null },
      { onConflict: "parent_id,student_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const unlinkParent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ link_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("parent_links")
      .delete().eq("id", data.link_id).eq("tenant_id", tenant_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const createParent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    email: z.string().trim().email().max(255),
    full_name: z.string().trim().min(1).max(150),
    phone: z.string().trim().max(40).optional().or(z.literal("")),
    password: z.string().min(8).max(128).optional().or(z.literal("")),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { tenant_id } = await tenantOf(context);
    await assertStaff(context, tenant_id);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.toLowerCase();
    const { data: existing } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const existingUser = (existing?.users ?? []).find((u) => (u.email ?? "").toLowerCase() === email);
    let uid: string;
    let generatedPassword: string | null = null;
    let created = false;
    if (existingUser) {
      uid = existingUser.id;
      const { data: roles } = await supabaseAdmin
        .from("user_roles").select("role").eq("user_id", uid).eq("tenant_id", tenant_id);
      const roleList = (roles ?? []).map((r: any) => r.role);
      if (roleList.length && !roleList.includes("parent")) {
        throw new Error(
          `Ese correo ya está registrado en este colegio con el rol "${roleList.join(", ")}". ` +
          `Usa un correo distinto para el padre / tutor.`,
        );
      }
      if (roleList.includes("parent")) {
        throw new Error("Ya existe un padre / tutor con ese correo en este colegio.");
      }
    } else {
      const password = data.password && data.password.length >= 8
        ? data.password
        : `Cc-${Math.random().toString(36).slice(2, 10)}!`;
      if (!data.password) generatedPassword = password;
      const res = await supabaseAdmin.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { full_name: data.full_name },
      });
      if (res.error) throw new Error(res.error.message);
      uid = res.data.user!.id;
      created = true;
    }
    await supabaseAdmin.from("profiles").upsert({
      id: uid, tenant_id, full_name: data.full_name, phone: data.phone || null,
    });
    await supabaseAdmin.from("user_roles").upsert(
      { user_id: uid, tenant_id, role: "parent" },
      { onConflict: "user_id,tenant_id,role" },
    );
    return { ok: true, parent_id: uid, created, generated_password: generatedPassword };
  });

