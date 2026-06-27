import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { getStudentCalendar } from "@/lib/student-extras.functions";
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, MapPin } from "lucide-react";

export const Route = createFileRoute("/estudiante_/calendario")({
  head: () => ({ meta: [{ title: "Mi calendario — Class Center" }] }),
  component: StudentCalendar,
});

const DAYS = ["Lun","Mar","Mié","Jue","Vie","Sáb","Dom"];
const MONTHS = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

function StudentCalendar() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const today = new Date();
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const { start, end } = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59);
    return { start: first.toISOString(), end: last.toISOString() };
  }, [cursor]);

  const fn = useServerFn(getStudentCalendar);
  const { data } = useQuery({
    queryKey: ["student-calendar", start, end],
    queryFn: () => fn({ data: { start, end } }),
    enabled: !!user,
  });

  const byDate = useMemo(() => {
    const m = new Map<string, { kind: "task" | "event"; title: string; meta?: string }[]>();
    (data?.assignments ?? []).forEach((a: any) => {
      const k = a.due_date.slice(0, 10);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push({ kind: "task", title: a.title, meta: a.subject ?? a.class_name });
    });
    (data?.events ?? []).forEach((e: any) => {
      const k = String(e.starts_at).slice(0, 10);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push({ kind: "event", title: e.title, meta: e.location ?? e.category });
    });
    return m;
  }, [data]);

  // Build month grid (Mon-first)
  const grid = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const startDow = (first.getDay() + 6) % 7; // 0 = Monday
    const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const cells: { date: Date | null; key: string }[] = [];
    for (let i = 0; i < startDow; i++) cells.push({ date: null, key: `pad-${i}` });
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(cursor.getFullYear(), cursor.getMonth(), d);
      cells.push({ date: dt, key: dt.toISOString().slice(0, 10) });
    }
    while (cells.length % 7) cells.push({ date: null, key: `pad-end-${cells.length}` });
    return cells;
  }, [cursor]);

  const [selected, setSelected] = useState<string | null>(null);
  const selectedItems = selected ? (byDate.get(selected) ?? []) : [];

  const upcoming = useMemo(() => {
    const items: { date: string; kind: "task" | "event"; title: string; meta?: string }[] = [];
    (data?.assignments ?? []).forEach((a: any) => items.push({
      date: a.due_date.slice(0, 10), kind: "task", title: a.title, meta: a.subject ?? a.class_name,
    }));
    (data?.events ?? []).forEach((e: any) => items.push({
      date: String(e.starts_at).slice(0, 10), kind: "event", title: e.title, meta: e.location ?? e.category,
    }));
    const todayStr = new Date().toISOString().slice(0, 10);
    return items.filter((i) => i.date >= todayStr).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  }, [data]);

  return (
    <AppShell title="Mi calendario" subtitle="Tareas y eventos del colegio." back="/estudiante">
      <div className="grid gap-6 lg:grid-cols-[1fr,320px]">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="mb-4 flex items-center justify-between">
            <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
              className="rounded-md border border-border p-1.5 hover:bg-muted"><ChevronLeft className="h-4 w-4" /></button>
            <h2 className="font-display text-lg font-semibold">
              {MONTHS[cursor.getMonth()]} {cursor.getFullYear()}
            </h2>
            <button onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
              className="rounded-md border border-border p-1.5 hover:bg-muted"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs uppercase tracking-wider text-muted-foreground">
            {DAYS.map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {grid.map((c) => {
              if (!c.date) return <div key={c.key} className="h-20 rounded-md bg-muted/20" />;
              const items = byDate.get(c.key) ?? [];
              const isToday = c.key === new Date().toISOString().slice(0, 10);
              const isSel = c.key === selected;
              return (
                <button key={c.key} onClick={() => setSelected(c.key)}
                  className={`h-20 rounded-md border p-1 text-left text-xs transition ${
                    isSel ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                  }`}>
                  <div className={`mb-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-semibold ${
                    isToday ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                  }`}>{c.date.getDate()}</div>
                  <div className="space-y-0.5">
                    {items.slice(0, 2).map((it, i) => (
                      <div key={i} className={`truncate rounded px-1 py-0.5 text-[10px] ${
                        it.kind === "task" ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800"
                      }`}>{it.title}</div>
                    ))}
                    {items.length > 2 && <div className="text-[10px] text-muted-foreground">+{items.length - 2}</div>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          {selected ? (
            <div className="rounded-xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center gap-2 font-semibold">
                <CalendarDays className="h-4 w-4 text-primary" />
                {new Date(selected).toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "long" })}
              </div>
              {selectedItems.length === 0 && <div className="text-sm text-muted-foreground">Sin actividades.</div>}
              {selectedItems.map((it, i) => (
                <DayItem key={i} item={it} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4 text-center text-sm text-muted-foreground">
              Selecciona un día para ver detalles.
            </div>
          )}
          <div className="rounded-xl border border-border bg-card p-4">
            <div className="mb-3 font-semibold">Próximas</div>
            {upcoming.length === 0 && <div className="text-sm text-muted-foreground">Sin actividades pendientes.</div>}
            <div className="space-y-2">
              {upcoming.map((it, i) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  <span className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded ${
                    it.kind === "task" ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800"
                  }`}>{it.kind === "task" ? <ClipboardList className="h-3 w-3" /> : <CalendarDays className="h-3 w-3" />}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{it.title}</div>
                    <div className="text-xs text-muted-foreground">{it.date}{it.meta ? ` · ${it.meta}` : ""}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function DayItem({ item }: { item: { kind: "task" | "event"; title: string; meta?: string } }) {
  return (
    <div className="mb-2 rounded-md border border-border bg-background p-3 text-sm">
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-[10px] ${
          item.kind === "task" ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800"
        }`}>{item.kind === "task" ? "Tarea" : "Evento"}</span>
        <span className="font-medium">{item.title}</span>
      </div>
      {item.meta && (
        <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3" /> {item.meta}
        </div>
      )}
    </div>
  );
}
