import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { getStudentOverview } from "@/lib/academic.functions";
import { CalendarClock, GraduationCap, CheckCircle2, BookOpen, CalendarDays, TrendingUp, Bell } from "lucide-react";
import { ReportCardButton } from "@/components/report-card-button";

export const Route = createFileRoute("/estudiante")({
  head: () => ({ meta: [{ title: "Estudiante — Class Center" }] }),
  component: StudentHome,
});

function StudentHome() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);
  const fn = useServerFn(getStudentOverview);
  const { data } = useQuery({
    queryKey: ["student-overview"], queryFn: () => fn({ data: {} }), enabled: !!user,
  });
  return <StudentDashboard data={data} title="Mi panel" subtitle="Resumen académico." studentId={user?.id} />;
}

export function StudentDashboard({ data, title, subtitle, back, studentId }: { data: any; title: string; subtitle?: string; back?: string; studentId?: string }) {
  const upcoming = useMemo(() => {
    if (!data) return [];
    const now = new Date(); const in7 = new Date(now.getTime() + 7 * 86400000);
    return data.assignments
      .filter((a: any) => a.due_date && new Date(a.due_date) >= now && new Date(a.due_date) <= in7)
      .slice(0, 8);
  }, [data]);

  const avgByClass = useMemo(() => {
    if (!data) return [];
    const byClass = new Map<string, { sum: number; n: number; max: number }>();
    const aById = new Map(data.assignments.map((a: any) => [a.id, a]));
    data.grades.forEach((g: any) => {
      const a: any = aById.get(g.assignment_id);
      if (!a) return;
      const slot = byClass.get(a.class_id) ?? { sum: 0, n: 0, max: 0 };
      slot.sum += Number(g.score); slot.n += 1; slot.max += Number(a.max_score);
      byClass.set(a.class_id, slot);
    });
    return data.classes.map((c: any) => {
      const s = byClass.get(c.id);
      const pct = s && s.max > 0 ? Math.round((s.sum / s.max) * 100) : null;
      return { ...c, pct, count: s?.n ?? 0 };
    });
  }, [data]);

  const attRate = useMemo(() => {
    if (!data?.attendance.length) return null;
    const present = data.attendance.filter((a: any) => a.status === "present" || a.status === "late").length;
    return Math.round((present / data.attendance.length) * 100);
  }, [data]);

  return (
    <AppShell title={title} subtitle={subtitle} back={back} actions={studentId ? <ReportCardButton studentId={studentId} /> : undefined}>
      {!data ? (
        <div className="text-muted-foreground">Cargando…</div>
      ) : (
        <div className="space-y-8">
          <div className="flex flex-wrap gap-2">
            <Link to="/estudiante/calendario" className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm hover:border-primary">
              <CalendarDays className="h-4 w-4 text-primary" /> Mi calendario
            </Link>
            <Link to="/estudiante/progreso" className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm hover:border-primary">
              <TrendingUp className="h-4 w-4 text-primary" /> Mi progreso
            </Link>
            <Link to="/estudiante/notificaciones" className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm hover:border-primary">
              <Bell className="h-4 w-4 text-primary" /> Notificaciones
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat icon={GraduationCap} label="Asignaturas" value={data.classes.length} />
            <Stat icon={CalendarClock} label="Próximas entregas" value={upcoming.length} />
            <Stat icon={CheckCircle2} label="Asistencia" value={attRate == null ? "—" : `${attRate}%`} />
          </div>


          <section>
            <h2 className="font-display text-xl font-semibold">Próximas entregas (7 días)</h2>
            <div className="mt-3 space-y-2">
              {upcoming.length === 0 && <div className="text-sm text-muted-foreground">Sin tareas próximas.</div>}
              {upcoming.map((a: any) => (
                <div key={a.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3">
                  <div>
                    <div className="font-medium">{a.title}</div>
                    <div className="text-xs text-muted-foreground">Entrega: {a.due_date}</div>
                  </div>
                  <div className="text-xs text-muted-foreground">{a.max_score} pts</div>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">Promedio por asignatura</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {avgByClass.map((c: any) => (
                <Link key={c.id} to="/estudiante/clase/$classId" params={{ classId: c.id }}
                  className="group rounded-lg border border-border bg-card p-4 transition hover:border-primary hover:shadow-sm">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">{c.subjects?.name}</div>
                  <div className="mt-1 font-medium">{c.name}</div>
                  <div className="mt-2 flex items-end justify-between">
                    <div className="text-2xl font-display font-semibold">
                      {c.pct == null ? "—" : `${c.pct}%`}
                      <span className="ml-2 text-xs font-normal text-muted-foreground">({c.count} nota{c.count === 1 ? "" : "s"})</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-primary opacity-0 transition group-hover:opacity-100">
                      <BookOpen className="h-3.5 w-3.5" /> Aula
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}

function Stat({ icon: Icon, label, value }: { icon: any; label: string; value: any }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <div className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-2xl font-semibold">{value}</div>
    </div>
  );
}
