import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { getStudentOverview, getClassDetail } from "@/lib/academic.functions";
import { MaterialsTab } from "./profesor.clase.$classId";
import { GraduationCap, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/estudiante/clase/$classId")({
  head: () => ({ meta: [{ title: "Mi clase — Class Center" }] }),
  component: StudentClassDetail,
});

function StudentClassDetail() {
  const { classId } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const fnDetail = useServerFn(getClassDetail);
  const fnOverview = useServerFn(getStudentOverview);

  const { data: detail } = useQuery({
    queryKey: ["class-detail", classId],
    queryFn: () => fnDetail({ data: { class_id: classId } }),
    enabled: !!user,
  });
  const { data: overview } = useQuery({
    queryKey: ["student-overview"],
    queryFn: () => fnOverview({ data: {} }),
    enabled: !!user,
  });

  const myAvg = useMemo(() => {
    if (!overview) return null;
    const aIds = new Set(overview.assignments.filter((a: any) => a.class_id === classId).map((a: any) => a.id));
    const maxById = new Map(overview.assignments.map((a: any) => [a.id, Number(a.max_score)]));
    let sum = 0, max = 0, n = 0;
    overview.grades.forEach((g: any) => {
      if (!aIds.has(g.assignment_id)) return;
      sum += Number(g.score); max += maxById.get(g.assignment_id) ?? 0; n += 1;
    });
    return { pct: max > 0 ? Math.round((sum / max) * 100) : null, n };
  }, [overview, classId]);

  const attRate = useMemo(() => {
    if (!overview?.attendance.length) return null;
    const here = overview.attendance.filter((a: any) => a.class_id === classId);
    if (!here.length) return null;
    const present = here.filter((a: any) => a.status === "present" || a.status === "late").length;
    return Math.round((present / here.length) * 100);
  }, [overview, classId]);

  return (
    <AppShell
      title={detail?.class?.name ?? "Clase"}
      subtitle={detail ? `${detail.class.subjects?.name ?? ""} · ${detail.class.grade_level}${detail.class.section ? " · " + detail.class.section : ""}` : ""}
      back="/estudiante"
    >
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <GraduationCap className="h-4 w-4" /> Mi promedio
          </div>
          <div className="mt-1 font-display text-2xl font-semibold">
            {myAvg?.pct == null ? "—" : `${myAvg.pct}%`}
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              ({myAvg?.n ?? 0} nota{(myAvg?.n ?? 0) === 1 ? "" : "s"})
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4" /> Mi asistencia
          </div>
          <div className="mt-1 font-display text-2xl font-semibold">
            {attRate == null ? "—" : `${attRate}%`}
          </div>
        </div>
      </div>

      <MaterialsTab classId={classId} />
    </AppShell>
  );
}
