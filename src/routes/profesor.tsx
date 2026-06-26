import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { listMyClasses } from "@/lib/academic.functions";
import { BookOpen, Users, HeartPulse } from "lucide-react";

export const Route = createFileRoute("/profesor")({
  head: () => ({ meta: [{ title: "Profesor — Class Center" }] }),
  component: TeacherHome,
});

function TeacherHome() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);
  const fn = useServerFn(listMyClasses);
  const { data: classes = [], isLoading } = useQuery({
    queryKey: ["my-classes"], queryFn: () => fn(), enabled: !!user,
  });

  return (
    <AppShell title="Mis clases" subtitle="Gestiona asistencia, tareas y calificaciones de cada sección.">
      <div className="mb-5 flex flex-wrap gap-2">
        <Link
          to="/profesor/referimientos"
          className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm font-medium hover:border-primary/40"
        >
          <HeartPulse className="h-4 w-4 text-[#3F7D6B]" /> Referir alumno al psicólogo
        </Link>
      </div>
      {isLoading ? (
        <div className="text-muted-foreground">Cargando…</div>
      ) : classes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center text-muted-foreground">
          Aún no tienes clases asignadas. Pídele al administrador del colegio que te asigne una.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((c: any) => (
            <Link
              key={c.id}
              to="/profesor/clase/$classId"
              params={{ classId: c.id }}
              className="group rounded-xl border border-border bg-card p-5 transition hover:border-primary/40 hover:shadow-sm"
            >
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5" /> {c.subjects?.name ?? "Asignatura"}
              </div>
              <div className="mt-3 font-display text-lg font-semibold">{c.name}</div>
              <div className="text-sm text-muted-foreground">
                {c.grade_level}{c.section ? ` · Sección ${c.section}` : ""}
              </div>
              <div className="mt-4 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Users className="h-4 w-4" /> {c.student_count} estudiante{c.student_count === 1 ? "" : "s"}
              </div>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
