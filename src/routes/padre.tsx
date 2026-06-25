import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { getMyChildren, getStudentOverview } from "@/lib/academic.functions";
import { getParentDashboard } from "@/lib/parent-extras.functions";
import { StudentDashboard } from "./estudiante";
import {
  Users, FileSignature, GraduationCap, CalendarClock, CheckCircle2,
  AlertTriangle, FileText, CalendarDays, LayoutGrid, User,
} from "lucide-react";

export const Route = createFileRoute("/padre")({
  head: () => ({ meta: [{ title: "Padres — Class Center" }] }),
  component: ParentHome,
});

function ParentHome() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const fnKids = useServerFn(getMyChildren);
  const fnDash = useServerFn(getParentDashboard);
  const fnOverview = useServerFn(getStudentOverview);

  const { data: kids = [] } = useQuery({
    queryKey: ["my-kids"], queryFn: () => fnKids(), enabled: !!user,
  });
  const { data: dashboard } = useQuery({
    queryKey: ["parent-dashboard"], queryFn: () => fnDash(), enabled: !!user,
  });

  const [view, setView] = useState<"all" | string>("all"); // "all" = consolidated, otherwise child id

  const { data: overview } = useQuery({
    queryKey: ["student-overview", view],
    queryFn: () => fnOverview({ data: { student_id: view } }),
    enabled: view !== "all",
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

  const selectedChild = view === "all" ? null : kids.find((k: any) => k.id === view);

  return (
    <>
      <div className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <Users className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground mr-1">Vista:</span>
          <button
            onClick={() => setView("all")}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm ${view === "all" ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-muted"}`}
          >
            <LayoutGrid className="h-3.5 w-3.5" /> Todos ({kids.length})
          </button>
          {kids.map((k: any) => (
            <button key={k.id} onClick={() => setView(k.id)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm ${view === k.id ? "border-primary bg-primary/10 text-primary" : "border-border bg-background hover:bg-muted"}`}>
              <User className="h-3.5 w-3.5" /> {k.full_name}
            </button>
          ))}
          <Link to="/padre/gestiones"
            className="ml-auto inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted">
            <FileSignature className="h-4 w-4" /> Gestiones
          </Link>
        </div>
      </div>

      {view === "all" ? (
        <ConsolidatedView dashboard={dashboard} onSelectChild={setView} />
      ) : (
        <StudentDashboard
          data={overview}
          title={selectedChild?.full_name ?? "Resumen del estudiante"}
          subtitle={selectedChild?.relationship ? `Vínculo: ${selectedChild.relationship}` : undefined}
          studentId={view}
        />
      )}
    </>
  );
}

function ConsolidatedView({ dashboard, onSelectChild }: { dashboard: any; onSelectChild: (id: string) => void }) {
  if (!dashboard) {
    return <AppShell title="Resumen familiar"><div className="text-muted-foreground">Cargando…</div></AppShell>;
  }
  const t = dashboard.totals;
  return (
    <AppShell title="Resumen familiar" subtitle="Vista consolidada de todos tus hijos/as">
      <div className="space-y-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Kpi icon={Users} label="Hijos/as" value={t.children} tone="primary" />
          <Kpi icon={CalendarClock} label="Entregas próximas" value={t.upcoming} tone="primary" />
          <Kpi icon={FileSignature} label="Autorizaciones pendientes" value={t.pendingConsents} tone={t.pendingConsents ? "warn" : "muted"} />
          <Kpi icon={CalendarDays} label="Citas en curso" value={t.openAppointments} tone="muted" />
          <Kpi icon={AlertTriangle} label="Justificaciones en revisión" value={t.pendingJustifications} tone={t.pendingJustifications ? "warn" : "muted"} />
        </div>

        <section>
          <h2 className="font-display text-xl font-semibold">Por hijo/a</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            {dashboard.children.map((c: any) => (
              <ChildCard key={c.id} child={c} onOpen={() => onSelectChild(c.id)} />
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}

function ChildCard({ child, onOpen }: { child: any; onOpen: () => void }) {
  const att = child.attendance.percentage;
  const attTone = att == null ? "text-muted-foreground" : att >= 90 ? "text-emerald-600" : att >= 75 ? "text-amber-600" : "text-rose-600";
  const avg = child.average;
  const avgTone = avg == null ? "text-muted-foreground" : avg >= 70 ? "text-emerald-600" : avg >= 60 ? "text-amber-600" : "text-rose-600";

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-display text-lg font-semibold">{child.full_name}</div>
          {child.relationship && (
            <div className="text-xs text-muted-foreground">Vínculo: {child.relationship}</div>
          )}
        </div>
        <button onClick={onOpen}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium hover:border-primary hover:text-primary">
          Ver detalle →
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <Mini label="Asignaturas" value={child.classes.length} icon={GraduationCap} />
        <Mini label="Promedio" value={avg == null ? "—" : `${avg}%`} valueClassName={avgTone} />
        <Mini label="Asistencia (30d)" value={att == null ? "—" : `${att}%`} icon={CheckCircle2} valueClassName={attTone} />
      </div>

      {(child.pendingConsents.length > 0 || child.pendingJustifications.length > 0 || child.appointments.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {child.pendingConsents.length > 0 && (
            <Pill icon={FileSignature} tone="warn">{child.pendingConsents.length} autorización{child.pendingConsents.length === 1 ? "" : "es"} por firmar</Pill>
          )}
          {child.appointments.length > 0 && (
            <Pill icon={CalendarDays} tone="info">{child.appointments.length} cita{child.appointments.length === 1 ? "" : "s"}</Pill>
          )}
          {child.pendingJustifications.length > 0 && (
            <Pill icon={FileText} tone="muted">{child.pendingJustifications.length} justificación{child.pendingJustifications.length === 1 ? "" : "es"} en revisión</Pill>
          )}
        </div>
      )}

      <div className="mt-4">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Próximas entregas (14 días)</div>
        <div className="mt-2 space-y-1.5">
          {child.upcoming.length === 0 && (
            <div className="text-sm text-muted-foreground">Sin tareas próximas.</div>
          )}
          {child.upcoming.slice(0, 4).map((a: any) => (
            <div key={a.id} className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-3 py-1.5 text-sm">
              <span className="truncate">{a.title}</span>
              <span className="ml-3 shrink-0 text-xs text-muted-foreground">{a.due_date}</span>
            </div>
          ))}
          {child.upcoming.length > 4 && (
            <div className="text-xs text-muted-foreground">+{child.upcoming.length - 4} más…</div>
          )}
        </div>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tone = "primary" }: { icon: any; label: string; value: any; tone?: "primary" | "warn" | "muted" }) {
  const toneCls = tone === "warn" ? "bg-amber-500/10 text-amber-600" : tone === "muted" ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary";
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className={`flex h-9 w-9 items-center justify-center rounded-md ${toneCls}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="mt-2 text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-display text-2xl font-semibold">{value}</div>
    </div>
  );
}

function Mini({ label, value, icon: Icon, valueClassName }: { label: string; value: any; icon?: any; valueClassName?: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/20 p-2">
      <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
        {Icon && <Icon className="h-3 w-3" />} {label}
      </div>
      <div className={`mt-1 font-display text-lg font-semibold ${valueClassName ?? ""}`}>{value}</div>
    </div>
  );
}

function Pill({ icon: Icon, tone, children }: { icon: any; tone: "warn" | "info" | "muted"; children: any }) {
  const cls = tone === "warn"
    ? "bg-amber-500/10 text-amber-700 border-amber-500/30"
    : tone === "info"
    ? "bg-primary/10 text-primary border-primary/30"
    : "bg-muted text-muted-foreground border-border";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs ${cls}`}>
      <Icon className="h-3 w-3" /> {children}
    </span>
  );
}
