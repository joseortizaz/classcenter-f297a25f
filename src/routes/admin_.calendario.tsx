import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getAcademicCalendar, createAcademicPeriod, deleteAcademicPeriod,
  createTenantEvent, deleteTenantEvent,
} from "@/lib/admin-extras.functions";
import {
  listInstitutionalEvents, upsertInstitutionalEvent, deleteInstitutionalEvent, seedDominicanHolidays,
} from "@/lib/calendar.functions";
import { ArrowLeft, CalendarDays, Plus, Trash2, BookOpen, Megaphone, ClipboardList, Flag, Sparkles } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin_/calendario")({
  head: () => ({ meta: [{ title: "Calendario académico — Class Center" }] }),
  component: AdminCalendarPage,
});

function AdminCalendarPage() {
  const qc = useQueryClient();
  const fn = useServerFn(getAcademicCalendar);
  const { data, isLoading } = useQuery({ queryKey: ["admin-calendar"], queryFn: () => fn() });

  const fnPeriod = useServerFn(createAcademicPeriod);
  const fnDelPeriod = useServerFn(deleteAcademicPeriod);
  const fnEvent = useServerFn(createTenantEvent);
  const fnDelEvent = useServerFn(deleteTenantEvent);

  const mPeriod = useMutation({
    mutationFn: (d: any) => fnPeriod({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-calendar"] }); toast.success("Período creado"); },
    onError: (e: any) => toast.error(e.message),
  });
  const mDelPeriod = useMutation({
    mutationFn: (id: string) => fnDelPeriod({ data: { id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-calendar"] }); toast.success("Eliminado"); },
  });
  const mEvent = useMutation({
    mutationFn: (d: any) => fnEvent({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-calendar"] }); toast.success("Evento creado"); },
    onError: (e: any) => toast.error(e.message),
  });
  const mDelEvent = useMutation({
    mutationFn: (id: string) => fnDelEvent({ data: { id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-calendar"] }); toast.success("Eliminado"); },
  });

  const timeline = useMemo(() => {
    if (!data) return [] as Array<any>;
    const items: any[] = [];
    data.periods.forEach((p: any) => items.push({
      kind: "Período", color: "bg-violet-100 text-violet-700", date: p.start_date,
      title: p.name, sub: `${p.start_date} → ${p.end_date}${p.is_active ? " · activo" : ""}`,
    }));
    data.events.forEach((e: any) => items.push({
      kind: "Evento", color: "bg-sky-100 text-sky-700",
      date: e.starts_at?.slice(0, 10),
      title: e.title, sub: [e.category, e.location].filter(Boolean).join(" · ") || "—",
    }));
    data.assignments.forEach((a: any) => items.push({
      kind: "Tarea", color: "bg-amber-100 text-amber-800", date: a.due_date,
      title: a.title, sub: [a.subject_name, a.class_name].filter(Boolean).join(" · ") || "—",
    }));
    return items.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  }, [data]);

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Administración
          </Link>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <div className="font-display text-base font-semibold">Calendario académico</div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
        {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : (
          <>
            <section className="grid gap-4 md:grid-cols-2">
              {/* Períodos */}
              <div className="rounded-lg border border-border bg-card p-5">
                <div className="flex items-center gap-2 mb-3">
                  <BookOpen className="h-4 w-4 text-primary" />
                  <h2 className="font-display text-lg">Períodos académicos</h2>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    mPeriod.mutate({
                      name: fd.get("name"),
                      start_date: fd.get("start_date"),
                      end_date: fd.get("end_date"),
                      is_active: fd.get("is_active") === "on",
                    });
                    (e.target as HTMLFormElement).reset();
                  }}
                  className="space-y-2 mb-4"
                >
                  <input name="name" placeholder="Ej. Trimestre I 2026" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="date" name="start_date" required className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
                    <input type="date" name="end_date" required className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs"><input type="checkbox" name="is_active" /> Activo</label>
                  <button className="block w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"><Plus className="h-4 w-4 inline mr-1" />Agregar período</button>
                </form>
                <ul className="divide-y divide-border text-sm">
                  {data?.periods.map((p: any) => (
                    <li key={p.id} className="flex items-center justify-between py-2">
                      <div>
                        <div className="font-medium">{p.name} {p.is_active && <span className="ml-2 text-[10px] uppercase text-emerald-700">activo</span>}</div>
                        <div className="text-xs text-muted-foreground">{p.start_date} → {p.end_date}</div>
                      </div>
                      <button onClick={() => mDelPeriod.mutate(p.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                    </li>
                  ))}
                  {(!data || data.periods.length === 0) && <li className="py-3 text-muted-foreground">Sin períodos.</li>}
                </ul>
              </div>

              {/* Eventos */}
              <div className="rounded-lg border border-border bg-card p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Megaphone className="h-4 w-4 text-primary" />
                  <h2 className="font-display text-lg">Eventos institucionales</h2>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    mEvent.mutate({
                      title: fd.get("title"),
                      starts_at: fd.get("starts_at"),
                      ends_at: fd.get("ends_at") || "",
                      location: fd.get("location") || "",
                      category: fd.get("category") || "",
                      is_published: true,
                    });
                    (e.target as HTMLFormElement).reset();
                  }}
                  className="space-y-2 mb-4"
                >
                  <input name="title" placeholder="Ej. Acto cívico" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                  <div className="grid grid-cols-2 gap-2">
                    <input type="datetime-local" name="starts_at" required className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
                    <input type="datetime-local" name="ends_at" className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input name="category" placeholder="Categoría" className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
                    <input name="location" placeholder="Lugar" className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
                  </div>
                  <button className="block w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"><Plus className="h-4 w-4 inline mr-1" />Agregar evento</button>
                </form>
                <ul className="divide-y divide-border text-sm max-h-72 overflow-y-auto">
                  {data?.events.map((e: any) => (
                    <li key={e.id} className="flex items-center justify-between py-2">
                      <div>
                        <div className="font-medium">{e.title}</div>
                        <div className="text-xs text-muted-foreground">{new Date(e.starts_at).toLocaleString()} {e.location ? `· ${e.location}` : ""}</div>
                      </div>
                      <button onClick={() => mDelEvent.mutate(e.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                    </li>
                  ))}
                  {(!data || data.events.length === 0) && <li className="py-3 text-muted-foreground">Sin eventos.</li>}
                </ul>
              </div>
            </section>

            {/* Timeline unificado */}
            <section className="rounded-lg border border-border bg-card p-5">
              <div className="flex items-center gap-2 mb-3">
                <ClipboardList className="h-4 w-4 text-primary" />
                <h2 className="font-display text-lg">Vista unificada</h2>
                <span className="ml-2 text-xs text-muted-foreground">Períodos + eventos + tareas próximas</span>
              </div>
              <ul className="divide-y divide-border text-sm">
                {timeline.map((t, i) => (
                  <li key={i} className="flex items-center gap-3 py-2">
                    <div className="w-24 shrink-0 text-xs text-muted-foreground">{t.date ?? "—"}</div>
                    <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${t.color}`}>{t.kind}</span>
                    <div className="flex-1">
                      <div className="font-medium">{t.title}</div>
                      <div className="text-xs text-muted-foreground">{t.sub}</div>
                    </div>
                  </li>
                ))}
                {timeline.length === 0 && <li className="py-6 text-center text-muted-foreground">Sin elementos.</li>}
              </ul>
            </section>

            <InstitutionalSection />
          </>
        )}
      </main>
    </div>
  );
}

function InstitutionalSection() {
  const qc = useQueryClient();
  const listFn = useServerFn(listInstitutionalEvents);
  const upsertFn = useServerFn(upsertInstitutionalEvent);
  const delFn = useServerFn(deleteInstitutionalEvent);
  const seedFn = useServerFn(seedDominicanHolidays);

  const { data = [], isLoading } = useQuery({
    queryKey: ["inst-cal"], queryFn: () => listFn(),
  });

  const mUpsert = useMutation({
    mutationFn: (d: any) => upsertFn({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["inst-cal"] }); toast.success("Guardado"); },
    onError: (e: any) => toast.error(e.message),
  });
  const mDel = useMutation({
    mutationFn: (id: string) => delFn({ data: { id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["inst-cal"] }); toast.success("Eliminado"); },
  });
  const mSeed = useMutation({
    mutationFn: (year: number) => seedFn({ data: { year } }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["inst-cal"] }); toast.success(`Sembrados ${r.inserted} feriados para ${r.year}`); },
    onError: (e: any) => toast.error(e.message),
  });

  const catColor: Record<string, string> = {
    feriado: "bg-red-100 text-red-700",
    examen: "bg-purple-100 text-purple-700",
    reunion: "bg-blue-100 text-blue-700",
    sin_clases: "bg-orange-100 text-orange-700",
    actividad: "bg-emerald-100 text-emerald-700",
    evaluacion_docente: "bg-indigo-100 text-indigo-700",
    otro: "bg-slate-100 text-slate-700",
  };

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Flag className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg">Calendario institucional</h2>
          <span className="ml-2 text-xs text-muted-foreground">Feriados, exámenes, reuniones, días sin clases</span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => mSeed.mutate(new Date().getFullYear())}
            className="inline-flex items-center gap-1.5 rounded-md border border-input bg-white px-3 py-1.5 text-xs hover:bg-muted">
            <Sparkles className="h-3.5 w-3.5" /> Sembrar feriados RD {new Date().getFullYear()}
          </button>
          <button onClick={() => mSeed.mutate(new Date().getFullYear() + 1)}
            className="inline-flex items-center gap-1.5 rounded-md border border-input bg-white px-3 py-1.5 text-xs hover:bg-muted">
            <Sparkles className="h-3.5 w-3.5" /> {new Date().getFullYear() + 1}
          </button>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          mUpsert.mutate({
            title: fd.get("title"),
            category: fd.get("category"),
            starts_at: fd.get("starts_at"),
            ends_at: fd.get("ends_at") || "",
            all_day: fd.get("all_day") === "on",
            location: fd.get("location") || "",
            description: fd.get("description") || "",
          });
          (e.target as HTMLFormElement).reset();
        }}
        className="mb-4 grid gap-2 md:grid-cols-6"
      >
        <input name="title" placeholder="Título" required className="md:col-span-2 rounded-md border border-input bg-background px-3 py-2 text-sm" />
        <select name="category" required className="rounded-md border border-input bg-background px-2 py-2 text-sm">
          <option value="feriado">Feriado</option>
          <option value="examen">Examen</option>
          <option value="reunion">Reunión</option>
          <option value="sin_clases">Sin clases</option>
          <option value="actividad">Actividad</option>
          <option value="evaluacion_docente">Evaluación docente</option>
          <option value="otro">Otro</option>
        </select>
        <input type="datetime-local" name="starts_at" required className="rounded-md border border-input bg-background px-2 py-2 text-sm" />
        <input type="datetime-local" name="ends_at" className="rounded-md border border-input bg-background px-2 py-2 text-sm" />
        <label className="inline-flex items-center gap-2 text-xs"><input type="checkbox" name="all_day" /> Todo el día</label>
        <input name="location" placeholder="Lugar" className="md:col-span-3 rounded-md border border-input bg-background px-3 py-2 text-sm" />
        <input name="description" placeholder="Descripción (opcional)" className="md:col-span-2 rounded-md border border-input bg-background px-3 py-2 text-sm" />
        <button className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          <Plus className="inline h-4 w-4 mr-1" /> Agregar
        </button>
      </form>

      {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : (
        <ul className="divide-y divide-border text-sm max-h-96 overflow-y-auto">
          {data.map((e: any) => (
            <li key={e.id} className="flex items-center gap-3 py-2">
              <div className="w-32 shrink-0 text-xs text-muted-foreground">
                {new Date(e.starts_at).toLocaleDateString("es-DO", { day: "2-digit", month: "short", year: "2-digit" })}
              </div>
              <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${catColor[e.category] ?? "bg-muted"}`}>
                {e.category}
              </span>
              <div className="flex-1">
                <div className="font-medium">{e.title}</div>
                <div className="text-xs text-muted-foreground">
                  {e.location || "—"}{e.source === "official_holidays_do" ? " · oficial RD" : ""}
                </div>
              </div>
              <button onClick={() => mDel.mutate(e.id)} className="text-muted-foreground hover:text-destructive">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
          {data.length === 0 && <li className="py-6 text-center text-muted-foreground">Sin eventos institucionales.</li>}
        </ul>
      )}
    </section>
  );
}
