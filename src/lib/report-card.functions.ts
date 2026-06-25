import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const schema = z.object({
  studentId: z.string().uuid(),
  periodId: z.string().uuid(),
});

export const getReportCardData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => schema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Authorization: admin OR teacher of any of student's classes OR student self OR parent of student
    const { data: profile } = await supabase
      .from("profiles").select("tenant_id").eq("id", userId).maybeSingle();
    const tenantId = profile?.tenant_id;
    if (!tenantId) throw new Error("Sin colegio asignado");

    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId, _tenant_id: tenantId, _role: "admin",
    });

    let allowed = !!isAdmin || userId === data.studentId;
    if (!allowed) {
      const { data: parentLink } = await supabase
        .from("parent_links").select("id")
        .eq("parent_id", userId).eq("student_id", data.studentId).maybeSingle();
      if (parentLink) allowed = true;
    }
    if (!allowed) {
      // teacher of any class the student is enrolled in
      const { data: teaching } = await supabase
        .from("enrollments")
        .select("classes!inner(teacher_id)")
        .eq("student_id", data.studentId);
      if ((teaching ?? []).some((row: any) => row.classes?.teacher_id === userId)) allowed = true;
    }
    if (!allowed) throw new Error("No autorizado");

    // Student profile
    const { data: student } = await supabase
      .from("profiles").select("id, full_name").eq("id", data.studentId).maybeSingle();

    // Tenant
    const { data: tenant } = await supabase
      .from("tenants").select("name").eq("id", tenantId).maybeSingle();

    // Period
    const { data: period } = await supabase
      .from("academic_periods").select("*").eq("id", data.periodId).maybeSingle();
    if (!period) throw new Error("Período no encontrado");

    // Classes student is enrolled in for this period
    const { data: enrollments } = await supabase
      .from("enrollments")
      .select("class_id, classes!inner(id, name, grade_level, section, period_id, subject_id, subjects(name))")
      .eq("student_id", data.studentId);
    const classes = (enrollments ?? [])
      .map((e: any) => e.classes)
      .filter((c: any) => c && c.period_id === data.periodId);

    // Grades per class
    const subjects: Array<{ subject: string; className: string; average: number | null; count: number }> = [];
    for (const c of classes) {
      const { data: assigns } = await supabase
        .from("assignments").select("id, max_score").eq("class_id", c.id);
      const ids = (assigns ?? []).map((a: any) => a.id);
      const maxMap = new Map((assigns ?? []).map((a: any) => [a.id, Number(a.max_score) || 100]));
      if (ids.length === 0) {
        subjects.push({ subject: c.subjects?.name ?? c.name, className: c.name, average: null, count: 0 });
        continue;
      }
      const { data: grades } = await supabase
        .from("grades").select("score, assignment_id")
        .eq("student_id", data.studentId).in("assignment_id", ids);
      const list = grades ?? [];
      if (list.length === 0) {
        subjects.push({ subject: c.subjects?.name ?? c.name, className: c.name, average: null, count: 0 });
        continue;
      }
      const totalPct = list.reduce((s: number, g: any) => {
        const max = maxMap.get(g.assignment_id) || 100;
        return s + (Number(g.score) / max) * 100;
      }, 0);
      subjects.push({
        subject: c.subjects?.name ?? c.name,
        className: c.name,
        average: Math.round((totalPct / list.length) * 10) / 10,
        count: list.length,
      });
    }

    const avgs = subjects.filter((s) => s.average !== null).map((s) => s.average as number);
    const overall = avgs.length ? Math.round((avgs.reduce((a, b) => a + b, 0) / avgs.length) * 10) / 10 : null;

    // Attendance within period
    const classIds = classes.map((c: any) => c.id);
    let presents = 0, absents = 0, late = 0, total = 0;
    if (classIds.length > 0) {
      const { data: atts } = await supabase
        .from("attendance")
        .select("status")
        .eq("student_id", data.studentId)
        .in("class_id", classIds)
        .gte("date", period.start_date)
        .lte("date", period.end_date);
      for (const a of atts ?? []) {
        total++;
        if (a.status === "present") presents++;
        else if (a.status === "absent") absents++;
        else if (a.status === "late") late++;
      }
    }
    const attendancePct = total > 0 ? Math.round((presents / total) * 1000) / 10 : null;

    // Qualitative comments for the period
    const { data: qcs } = await context.supabase
      .from("qualitative_comments")
      .select("class_id, comment, strengths, areas_to_improve, conduct_rating")
      .eq("student_id", data.studentId)
      .eq("period_id", data.periodId)
      .in("class_id", classIds.length ? classIds : ["00000000-0000-0000-0000-000000000000"]);
    const classNameById = new Map(classes.map((c: any) => [c.id, c.subjects?.name ?? c.name]));
    const comments = (qcs ?? []).map((q: any) => ({
      subject: classNameById.get(q.class_id) ?? "—",
      comment: q.comment ?? "",
      strengths: q.strengths ?? "",
      areas_to_improve: q.areas_to_improve ?? "",
      conduct_rating: q.conduct_rating ?? "",
    }));

    return {
      tenant: { name: tenant?.name ?? "Class Center" },
      student: { id: student?.id, name: student?.full_name ?? "Estudiante" },
      period,
      subjects,
      overall,
      attendance: { presents, absents, late, total, percentage: attendancePct },
      comments,
      issuedAt: new Date().toISOString(),
    };
  });
