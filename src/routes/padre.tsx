import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { getMyChildren, getStudentOverview } from "@/lib/academic.functions";
import { StudentDashboard } from "./estudiante";
import { Users, FileSignature } from "lucide-react";

export const Route = createFileRoute("/padre")({
  head: () => ({ meta: [{ title: "Padres — Class Center" }] }),
  component: ParentHome,
});

function ParentHome() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);
  const fnKids = useServerFn(getMyChildren);
  const fnOverview = useServerFn(getStudentOverview);
  const { data: kids = [] } = useQuery({ queryKey: ["my-kids"], queryFn: () => fnKids(), enabled: !!user });
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => { if (!selected && kids.length) setSelected(kids[0].id); }, [kids, selected]);

  const { data: overview } = useQuery({
    queryKey: ["student-overview", selected],
    queryFn: () => fnOverview({ data: { student_id: selected! } }),
    enabled: !!selected,
  });

  if (kids.length === 0) {
    return (
      <AppShell title="Portal de padres">
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center text-muted-foreground">
          No tienes hijos vinculados todavía. Solicita al colegio que asocie tu cuenta con tu hijo/a.
        </div>
      </AppShell>
    );
  }

  const child = kids.find((k: any) => k.id === selected);
  return (
    <>
      <div className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          {kids.length > 1 && (
            <>
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Hijo/a:</span>
              <select value={selected ?? ""} onChange={(e) => setSelected(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-1.5 text-sm">
                {kids.map((k: any) => <option key={k.id} value={k.id}>{k.full_name}</option>)}
              </select>
            </>
          )}
          <Link to="/padre/gestiones"
            className="ml-auto inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted">
            <FileSignature className="h-4 w-4" /> Gestiones (autorizaciones, citas, inasistencias)
          </Link>
        </div>
      </div>
      <StudentDashboard
        data={overview}
        title={child?.full_name ?? "Resumen del estudiante"}
        subtitle={child?.relationship ? `Vínculo: ${child.relationship}` : undefined}
        studentId={selected ?? undefined}
      />
    </>
  );
}
