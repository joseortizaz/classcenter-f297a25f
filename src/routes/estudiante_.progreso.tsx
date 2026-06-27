import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { getStudentProgress } from "@/lib/student-extras.functions";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";
import { TrendingUp } from "lucide-react";

export const Route = createFileRoute("/estudiante_/progreso")({
  head: () => ({ meta: [{ title: "Mi progreso — Class Center" }] }),
  component: StudentProgress,
});

function StudentProgress() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const fn = useServerFn(getStudentProgress);
  const { data } = useQuery({
    queryKey: ["student-progress"],
    queryFn: () => fn({ data: {} }),
    enabled: !!user,
  });

  const subjects = data?.series ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const activeSubject = subjects.find((s: any) => s.subject === selected) ?? subjects[0];

  const overallChart = useMemo(() => (data?.overall ?? []).map((p: any) => ({
    date: p.date, Nota: p.pct, Promedio: p.avg,
  })), [data]);

  const subjectChart = useMemo(() => {
    if (!activeSubject) return [];
    return activeSubject.points.map((p: any) => ({ date: p.date, Nota: p.pct, title: p.title }));
  }, [activeSubject]);

  return (
    <AppShell title="Mi progreso" subtitle="Evolución académica histórica." back="/estudiante">
      {!data ? (
        <div className="text-muted-foreground">Cargando…</div>
      ) : subjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center text-muted-foreground">
          Aún no tienes notas registradas.
        </div>
      ) : (
        <div className="space-y-8">
          {/* Overall progression */}
          <section className="rounded-xl border border-border bg-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg font-semibold">Progreso general</h2>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer>
                <LineChart data={overallChart} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <ReferenceLine y={70} stroke="#f59e0b" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="Nota" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="Promedio" stroke="#10b981" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Subjects average grid */}
          <section>
            <h2 className="mb-3 font-display text-lg font-semibold">Por asignatura</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.map((s: any) => {
                const isActive = (activeSubject?.subject === s.subject);
                return (
                  <button key={s.subject} onClick={() => setSelected(s.subject)}
                    className={`rounded-xl border p-4 text-left transition ${
                      isActive ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/50"
                    }`}>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">{s.subject}</div>
                    <div className="mt-1 flex items-end justify-between">
                      <div className="font-display text-2xl font-semibold">{s.average}%</div>
                      <div className="text-xs text-muted-foreground">{s.points.length} nota{s.points.length === 1 ? "" : "s"}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Active subject chart */}
          {activeSubject && (
            <section className="rounded-xl border border-border bg-card p-5">
              <h3 className="mb-3 font-display text-lg font-semibold">{activeSubject.subject}</h3>
              <div className="h-64 w-full">
                <ResponsiveContainer>
                  <LineChart data={subjectChart} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: any) => `${v}%`} labelFormatter={(l, p: any) => p?.[0]?.payload?.title ?? l} />
                    <ReferenceLine y={70} stroke="#f59e0b" strokeDasharray="4 4" />
                    <Line type="monotone" dataKey="Nota" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}
