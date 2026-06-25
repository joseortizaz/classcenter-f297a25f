import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function getTenantId(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase
    .from("profiles").select("tenant_id").eq("id", ctx.userId).maybeSingle();
  if (!data?.tenant_id) throw new Error("Usuario sin colegio asignado");
  return data.tenant_id as string;
}

// Calendar: tenant events + my assignments (resolves student or self)
export const getStudentCalendar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    student_id: z.string().uuid().optional(),
    start: z.string(),
    end: z.string(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const sid = data.student_id ?? context.userId;
    const tenantId = await getTenantId(context);

    // Events
    const { data: events } = await context.supabase
      .from("tenant_events")
      .select("id, title, description, starts_at, ends_at, location, category")
      .eq("tenant_id", tenantId)
      .eq("is_published", true)
      .gte("starts_at", data.start)
      .lte("starts_at", data.end)
      .order("starts_at");

    // Enrolled classes
    const { data: enrolls } = await context.supabase
      .from("enrollments")
      .select("class_id, classes(id, name, subjects(name))")
      .eq("student_id", sid);
    const classIds = (enrolls ?? []).map((e: any) => e.class_id);
    const classMap = new Map<string, { name: string; subject: string | null }>();
    (enrolls ?? []).forEach((e: any) => classMap.set(e.class_id, {
      name: e.classes?.name ?? "Clase",
      subject: e.classes?.subjects?.name ?? null,
    }));

    let assignments: any[] = [];
    if (classIds.length) {
      const { data: aRows } = await context.supabase
        .from("assignments")
        .select("id, class_id, title, due_date, max_score")
        .in("class_id", classIds)
        .not("due_date", "is", null)
        .gte("due_date", data.start.slice(0, 10))
        .lte("due_date", data.end.slice(0, 10));
      assignments = (aRows ?? []).map((a: any) => ({
        ...a,
        class_name: classMap.get(a.class_id)?.name ?? null,
        subject: classMap.get(a.class_id)?.subject ?? null,
      }));
    }

    return { events: events ?? [], assignments };
  });

// Historical progress: timeline of grades per subject for student
export const getStudentProgress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ student_id: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const sid = data.student_id ?? context.userId;
    if (sid !== context.userId) {
      const { data: link } = await context.supabase
        .from("parent_links").select("id")
        .eq("parent_id", context.userId).eq("student_id", sid).maybeSingle();
      if (!link) {
        const tenantId = await getTenantId(context);
        const { data: isAdmin } = await context.supabase.rpc("has_role", {
          _user_id: context.userId, _tenant_id: tenantId, _role: "admin",
        });
        if (!isAdmin) throw new Error("No autorizado");
      }
    }

    const { data: grades } = await context.supabase
      .from("grades")
      .select("score, created_at, assignment_id")
      .eq("student_id", sid)
      .order("created_at");
    const aIds = Array.from(new Set((grades ?? []).map((g: any) => g.assignment_id)));
    if (!aIds.length) return { series: [], overall: [] };

    const { data: assignments } = await context.supabase
      .from("assignments")
      .select("id, title, max_score, class_id")
      .in("id", aIds);
    const aMap = new Map((assignments ?? []).map((a: any) => [a.id, a]));
    const classIds = Array.from(new Set((assignments ?? []).map((a: any) => a.class_id)));

    const { data: classes } = await context.supabase
      .from("classes")
      .select("id, name, subjects(name)")
      .in("id", classIds);
    const cMap = new Map((classes ?? []).map((c: any) => [c.id, {
      class_name: c.name,
      subject: c.subjects?.name ?? c.name,
    }]));

    // Group by subject
    type Point = { date: string; pct: number; title: string };
    const bySubject = new Map<string, Point[]>();
    const overall: { date: string; pct: number }[] = [];
    (grades ?? []).forEach((g: any) => {
      const a: any = aMap.get(g.assignment_id);
      if (!a || !a.max_score) return;
      const pct = Math.round((Number(g.score) / Number(a.max_score)) * 100);
      const date = String(g.created_at).slice(0, 10);
      const subj = cMap.get(a.class_id)?.subject ?? "Otro";
      if (!bySubject.has(subj)) bySubject.set(subj, []);
      bySubject.get(subj)!.push({ date, pct, title: a.title });
      overall.push({ date, pct });
    });

    const series = Array.from(bySubject.entries()).map(([subject, points]) => ({
      subject,
      points,
      average: Math.round(points.reduce((s, p) => s + p.pct, 0) / points.length),
    }));

    // Sorted overall by date with rolling average
    overall.sort((a, b) => a.date.localeCompare(b.date));
    const overallAvg = overall.map((_, i, arr) => {
      const slice = arr.slice(0, i + 1);
      return {
        date: arr[i].date,
        pct: arr[i].pct,
        avg: Math.round(slice.reduce((s, p) => s + p.pct, 0) / slice.length),
      };
    });

    return { series, overall: overallAvg };
  });
