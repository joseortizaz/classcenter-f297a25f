import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import {
  ArrowLeft, HeartPulse, ShieldCheck, ClipboardList, BarChart3, Calendar,
  Plus, Trash2, Edit3, X, Inbox,
} from "lucide-react";
import {
  listTemplates, upsertTemplate, deleteTemplate,
  aggregateWellbeingReport,
  listAppointments, upsertAppointment, deleteAppointment,
  listStudentsLite,
} from "@/lib/psychologist-extras.functions";
import {
  listTenantTeacherReferrals, respondTeacherReferral,
} from "@/lib/teacher-referrals.functions";
import {
  listReports, getReport, updateReportStatus, postStaffMessage,
} from "@/lib/wellbeing-reports.functions";

export const Route = createFileRoute("/bienestar_/gestion")({
  head: () => ({ meta: [{ title: "Gestión psicológica — Class Center" }] }),
  component: PsychPanel,
});

type Tab = "templates" | "report" | "agenda" | "referrals" | "inbox";

function PsychPanel() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("templates");
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  return (
    <div className="min-h-screen bg-[#F4F7F6]">
      <header className="border-b border-emerald-900/10 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/bienestar" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Bienestar
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#3F7D6B] text-white">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-semibold">Gestión psicológica</div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" /> Confidencial
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap gap-2 border-b border-emerald-900/10">
          <TabBtn active={tab === "templates"} onClick={() => setTab("templates")} icon={<ClipboardList className="h-4 w-4" />}>
            Plantillas de evaluación
          </TabBtn>
          <TabBtn active={tab === "referrals"} onClick={() => setTab("referrals")} icon={<Inbox className="h-4 w-4" />}>
            Referimientos docentes
          </TabBtn>
          <TabBtn active={tab === "inbox"} onClick={() => setTab("inbox")} icon={<ShieldCheck className="h-4 w-4" />}>
            Buzón anónimo
          </TabBtn>
          <TabBtn active={tab === "report"} onClick={() => setTab("report")} icon={<BarChart3 className="h-4 w-4" />}>
            Reporte anónimo
          </TabBtn>
          <TabBtn active={tab === "agenda"} onClick={() => setTab("agenda")} icon={<Calendar className="h-4 w-4" />}>
            Agenda de sesiones
          </TabBtn>
        </div>

        {tab === "templates" && <TemplatesPanel />}
        {tab === "referrals" && <ReferralsPanel />}
        {tab === "inbox" && <InboxPanel />}
        {tab === "report" && <ReportPanel />}
        {tab === "agenda" && <AgendaPanel />}
      </main>
    </div>
  );
}

function TabBtn({ active, onClick, icon, children }: any) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition ${
        active ? "border-[#3F7D6B] text-[#3F7D6B]" : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {icon} {children}
    </button>
  );
}

// ====================== TEMPLATES ======================
function TemplatesPanel() {
  const qc = useQueryClient();
  const list = useServerFn(listTemplates);
  const upsert = useServerFn(upsertTemplate);
  const del = useServerFn(deleteTemplate);
  const [editing, setEditing] = useState<any | null>(null);

  const { data = [], isLoading } = useQuery({ queryKey: ["wb-templates"], queryFn: () => list() });

  const saveMut = useMutation({
    mutationFn: (d: any) => upsert({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["wb-templates"] }); setEditing(null); toast.success("Plantilla guardada"); },
    onError: (e: any) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["wb-templates"] }); toast.success("Eliminada"); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <section>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 className="font-display text-2xl">Plantillas psicométricas</h2>
          <p className="mt-1 text-sm text-muted-foreground">Define instrumentos reutilizables (escala Likert, sí/no, escala numérica) con interpretación automática por rango de puntaje.</p>
        </div>
        <button onClick={() => setEditing({ name: "", items: [], interpretation: [], scoring_method: "sum", is_active: true })}
          className="inline-flex items-center gap-2 rounded-md bg-[#3F7D6B] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#346759]">
          <Plus className="h-4 w-4" /> Nueva plantilla
        </button>
      </div>

      {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : data.length === 0 ? (
        <div className="rounded-lg border border-dashed border-emerald-900/15 bg-white p-10 text-center text-sm text-muted-foreground">
          Aún no hay plantillas. Crea la primera para aplicarla luego desde la ficha del estudiante.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-emerald-900/10 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-emerald-50/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr><th className="px-4 py-3">Nombre</th><th className="px-4 py-3">Categoría</th><th className="px-4 py-3">Ítems</th><th className="px-4 py-3">Puntaje</th><th className="px-4 py-3">Estado</th><th /></tr>
            </thead>
            <tbody>
              {data.map((t: any) => (
                <tr key={t.id} className="border-t border-emerald-900/5 hover:bg-emerald-50/30">
                  <td className="px-4 py-3 font-medium">{t.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{t.category || "—"}</td>
                  <td className="px-4 py-3">{(t.items ?? []).length}</td>
                  <td className="px-4 py-3 text-muted-foreground capitalize">{t.scoring_method}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${t.is_active ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground"}`}>{t.is_active ? "Activa" : "Inactiva"}</span></td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => setEditing(t)} className="mr-1 inline-flex items-center gap-1 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><Edit3 className="h-4 w-4" /></button>
                    <button onClick={() => { if (confirm("¿Eliminar plantilla?")) delMut.mutate(t.id); }} className="inline-flex items-center gap-1 rounded-md p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && <TemplateEditor initial={editing} onClose={() => setEditing(null)} onSave={(d: any) => saveMut.mutate(d)} saving={saveMut.isPending} />}
    </section>
  );
}

function TemplateEditor({ initial, onClose, onSave, saving }: any) {
  const [form, setForm] = useState<any>({ ...initial });
  const setField = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  const addItem = () => setField("items", [...(form.items ?? []), { id: `q${(form.items?.length ?? 0) + 1}`, text: "", type: "likert", min: 0, max: 4 }]);
  const updItem = (i: number, k: string, v: any) => setField("items", form.items.map((it: any, idx: number) => idx === i ? { ...it, [k]: v } : it));
  const rmItem = (i: number) => setField("items", form.items.filter((_: any, idx: number) => idx !== i));

  const addRange = () => setField("interpretation", [...(form.interpretation ?? []), { min: 0, max: 0, label: "", note: "" }]);
  const updRange = (i: number, k: string, v: any) => setField("interpretation", form.interpretation.map((r: any, idx: number) => idx === i ? { ...r, [k]: k === "min" || k === "max" ? Number(v) : v } : r));
  const rmRange = (i: number) => setField("interpretation", form.interpretation.filter((_: any, idx: number) => idx !== i));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-xl">{form.id ? "Editar" : "Nueva"} plantilla</h3>
          <button onClick={onClose}><X className="h-5 w-5" /></button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input label="Nombre" value={form.name} onChange={(v) => setField("name", v)} required className="col-span-2" />
          <Input label="Categoría" value={form.category || ""} onChange={(v) => setField("category", v)} placeholder="Ansiedad, Depresión, Autoestima…" />
          <Select label="Método de puntaje" value={form.scoring_method} onChange={(v) => setField("scoring_method", v)}
            options={[{ value: "sum", label: "Suma" }, { value: "average", label: "Promedio" }, { value: "none", label: "Sin puntaje" }]} />
          <div className="col-span-2">
            <label className="block text-xs font-medium text-muted-foreground">Descripción</label>
            <textarea value={form.description || ""} onChange={(e) => setField("description", e.target.value)} rows={2} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="font-medium">Ítems</h4>
            <button onClick={addItem} className="inline-flex items-center gap-1 rounded-md border border-input px-2.5 py-1 text-xs hover:bg-muted"><Plus className="h-3 w-3" /> Añadir ítem</button>
          </div>
          <div className="space-y-2">
            {form.items.map((it: any, i: number) => (
              <div key={i} className="rounded-md border border-emerald-900/10 bg-emerald-50/20 p-3">
                <div className="grid grid-cols-12 gap-2">
                  <input value={it.text} onChange={(e) => updItem(i, "text", e.target.value)} placeholder="Pregunta" className="col-span-7 rounded-md border border-input bg-white px-2 py-1 text-sm" />
                  <select value={it.type} onChange={(e) => updItem(i, "type", e.target.value)} className="col-span-2 rounded-md border border-input bg-white px-2 py-1 text-sm">
                    <option value="likert">Likert</option><option value="yesno">Sí / No</option><option value="scale">Escala</option><option value="text">Texto</option>
                  </select>
                  <input type="number" value={it.min ?? 0} onChange={(e) => updItem(i, "min", Number(e.target.value))} placeholder="min" className="col-span-1 rounded-md border border-input bg-white px-2 py-1 text-sm" />
                  <input type="number" value={it.max ?? 4} onChange={(e) => updItem(i, "max", Number(e.target.value))} placeholder="max" className="col-span-1 rounded-md border border-input bg-white px-2 py-1 text-sm" />
                  <button onClick={() => rmItem(i)} className="col-span-1 rounded-md text-rose-600 hover:bg-rose-50"><Trash2 className="mx-auto h-4 w-4" /></button>
                </div>
              </div>
            ))}
            {form.items.length === 0 && <p className="text-xs text-muted-foreground">Aún no hay ítems.</p>}
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="font-medium">Interpretación por rango</h4>
            <button onClick={addRange} className="inline-flex items-center gap-1 rounded-md border border-input px-2.5 py-1 text-xs hover:bg-muted"><Plus className="h-3 w-3" /> Añadir rango</button>
          </div>
          <div className="space-y-2">
            {form.interpretation.map((r: any, i: number) => (
              <div key={i} className="grid grid-cols-12 gap-2">
                <input type="number" value={r.min} onChange={(e) => updRange(i, "min", e.target.value)} placeholder="desde" className="col-span-2 rounded-md border border-input bg-white px-2 py-1 text-sm" />
                <input type="number" value={r.max} onChange={(e) => updRange(i, "max", e.target.value)} placeholder="hasta" className="col-span-2 rounded-md border border-input bg-white px-2 py-1 text-sm" />
                <input value={r.label} onChange={(e) => updRange(i, "label", e.target.value)} placeholder="Etiqueta" className="col-span-3 rounded-md border border-input bg-white px-2 py-1 text-sm" />
                <input value={r.note || ""} onChange={(e) => updRange(i, "note", e.target.value)} placeholder="Nota / recomendación" className="col-span-4 rounded-md border border-input bg-white px-2 py-1 text-sm" />
                <button onClick={() => rmRange(i)} className="col-span-1 rounded-md text-rose-600 hover:bg-rose-50"><Trash2 className="mx-auto h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between">
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setField("is_active", e.target.checked)} /> Activa
          </label>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-md px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
            <button disabled={saving} onClick={() => onSave(form)} className="rounded-md bg-[#3F7D6B] px-4 py-2 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
              {saving ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ====================== REPORT ======================
function ReportPanel() {
  const fn = useServerFn(aggregateWellbeingReport);
  const today = new Date().toISOString().slice(0, 10);
  const ninety = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(ninety);
  const [to, setTo] = useState(today);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["wb-report", from, to],
    queryFn: () => fn({ data: { from, to } }),
  });

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <h2 className="font-display text-2xl">Reporte agregado anónimo</h2>
          <p className="mt-1 text-sm text-muted-foreground">Estadísticas sin identificación personal. Útil para presentar al equipo directivo.</p>
        </div>
        <div className="ml-auto flex items-end gap-2">
          <div>
            <label className="block text-xs text-muted-foreground">Desde</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-md border border-input bg-white px-2 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-muted-foreground">Hasta</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-md border border-input bg-white px-2 py-1.5 text-sm" />
          </div>
          <button onClick={() => refetch()} className="rounded-md bg-[#3F7D6B] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#346759]">
            {isFetching ? "…" : "Actualizar"}
          </button>
        </div>
      </div>

      {isLoading || !data ? <div className="text-sm text-muted-foreground">Cargando…</div> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Estudiantes" value={data.totals.students} />
            <Stat label="Sesiones" value={data.totals.sessions} />
            <Stat label="Derivaciones" value={data.totals.referrals} />
            <Stat label="Evaluaciones" value={data.totals.assessments} />
          </div>

          <Card title="Semáforo de riesgo">
            <div className="grid grid-cols-3 gap-3">
              <RiskCell color="emerald" label="Estable" value={data.riskCounts.green} total={data.totals.students} />
              <RiskCell color="amber" label="Seguimiento" value={data.riskCounts.yellow} total={data.totals.students} />
              <RiskCell color="rose" label="Prioridad" value={data.riskCounts.red} total={data.totals.students} />
            </div>
          </Card>

          <Card title="Distribución por curso">
            {Object.keys(data.byGrade).length === 0 ? <p className="text-sm text-muted-foreground">Sin datos.</p> : (
              <table className="w-full text-sm">
                <thead className="text-xs uppercase text-muted-foreground"><tr><th className="px-2 py-1 text-left">Curso</th><th>Total</th><th>Estable</th><th>Seguimiento</th><th>Prioridad</th></tr></thead>
                <tbody>
                  {Object.entries(data.byGrade).map(([g, v]: any) => (
                    <tr key={g} className="border-t border-emerald-900/5"><td className="px-2 py-1.5">{g}</td><td className="text-center">{v.total}</td><td className="text-center text-emerald-700">{v.green}</td><td className="text-center text-amber-700">{v.yellow}</td><td className="text-center text-rose-700">{v.red}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card title="Derivaciones por tipo">
              <Bars data={data.refByType} />
            </Card>
            <Card title="Derivaciones por estado">
              <Bars data={data.refByStatus} />
            </Card>
          </div>

          <Card title="Sesiones por mes">
            <Bars data={data.sessionsByMonth} />
          </Card>

          <Card title="Evaluaciones aplicadas (promedio de puntaje)">
            {Object.keys(data.assessmentsByTemplate).length === 0 ? <p className="text-sm text-muted-foreground">Sin evaluaciones en el período.</p> : (
              <table className="w-full text-sm">
                <thead className="text-xs uppercase text-muted-foreground"><tr><th className="px-2 py-1 text-left">Instrumento</th><th>Aplicaciones</th><th>Promedio</th></tr></thead>
                <tbody>
                  {Object.entries(data.assessmentsByTemplate).map(([n, v]: any) => (
                    <tr key={n} className="border-t border-emerald-900/5"><td className="px-2 py-1.5">{n}</td><td className="text-center">{v.count}</td><td className="text-center">{v.avg.toFixed(2)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value }: any) {
  return (
    <div className="rounded-lg border border-emerald-900/10 bg-white p-4">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-3xl">{value}</div>
    </div>
  );
}
function Card({ title, children }: any) {
  return (
    <div className="rounded-lg border border-emerald-900/10 bg-white p-5">
      <h3 className="mb-3 font-display text-lg">{title}</h3>
      {children}
    </div>
  );
}
function RiskCell({ color, label, value, total }: any) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  const map: any = {
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
    amber: "bg-amber-50 text-amber-800 border-amber-200",
    rose: "bg-rose-50 text-rose-700 border-rose-200",
  };
  return (
    <div className={`rounded-md border p-3 ${map[color]}`}>
      <div className="text-xs uppercase">{label}</div>
      <div className="mt-1 font-display text-2xl">{value}</div>
      <div className="text-xs">{pct}%</div>
    </div>
  );
}
function Bars({ data }: { data: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(data));
  const entries = Object.entries(data);
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">Sin datos.</p>;
  return (
    <div className="space-y-1.5">
      {entries.map(([k, v]) => (
        <div key={k} className="flex items-center gap-2 text-xs">
          <div className="w-24 truncate text-muted-foreground">{k}</div>
          <div className="h-3 flex-1 rounded-full bg-muted">
            <div className="h-3 rounded-full bg-[#3F7D6B]" style={{ width: `${(v / max) * 100}%` }} />
          </div>
          <div className="w-8 text-right tabular-nums">{v}</div>
        </div>
      ))}
    </div>
  );
}

// ====================== AGENDA ======================
function AgendaPanel() {
  const qc = useQueryClient();
  const list = useServerFn(listAppointments);
  const upsert = useServerFn(upsertAppointment);
  const del = useServerFn(deleteAppointment);
  const listStudents = useServerFn(listStudentsLite);
  const [editing, setEditing] = useState<any | null>(null);

  const { data = [], isLoading } = useQuery({
    queryKey: ["wb-appts"],
    queryFn: () => list({ data: {} }),
  });
  const { data: students = [] } = useQuery({
    queryKey: ["wb-students-lite"],
    queryFn: () => listStudents(),
  });

  const saveMut = useMutation({
    mutationFn: (d: any) => upsert({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["wb-appts"] }); setEditing(null); toast.success("Cita guardada"); },
    onError: (e: any) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["wb-appts"] }); toast.success("Eliminada"); },
    onError: (e: any) => toast.error(e.message),
  });

  const grouped = useMemo(() => {
    const g: Record<string, any[]> = {};
    for (const a of data as any[]) {
      const d = new Date(a.scheduled_at).toLocaleDateString("es-DO", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
      g[d] ??= []; g[d].push(a);
    }
    return g;
  }, [data]);

  const newAppt = () => {
    const d = new Date(); d.setMinutes(0); d.setSeconds(0);
    setEditing({ title: "", scheduled_at: new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16), duration_minutes: 45, modality: "in_person", status: "scheduled", student_id: "" });
  };

  return (
    <section>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 className="font-display text-2xl">Agenda de sesiones</h2>
          <p className="mt-1 text-sm text-muted-foreground">Programa, reprograma y registra el resultado de cada sesión con el estudiante.</p>
        </div>
        <button onClick={newAppt} className="inline-flex items-center gap-2 rounded-md bg-[#3F7D6B] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#346759]">
          <Plus className="h-4 w-4" /> Nueva cita
        </button>
      </div>

      {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : Object.keys(grouped).length === 0 ? (
        <div className="rounded-lg border border-dashed border-emerald-900/15 bg-white p-10 text-center text-sm text-muted-foreground">
          Sin citas programadas en el rango actual.
        </div>
      ) : (
        <div className="space-y-5">
          {Object.entries(grouped).map(([day, items]) => (
            <div key={day}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{day}</h3>
              <div className="overflow-hidden rounded-lg border border-emerald-900/10 bg-white">
                {items.map((a: any) => (
                  <div key={a.id} className="flex items-start justify-between gap-3 border-b border-emerald-900/5 p-4 last:border-0">
                    <div className="flex gap-3">
                      <div className="rounded-md bg-emerald-50 px-3 py-2 text-center">
                        <div className="font-display text-base text-[#3F7D6B]">{new Date(a.scheduled_at).toLocaleTimeString("es-DO", { hour: "2-digit", minute: "2-digit" })}</div>
                        <div className="text-[10px] text-muted-foreground">{a.duration_minutes} min</div>
                      </div>
                      <div>
                        <div className="font-medium">{a.title}</div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {a.student?.full_name ? `${a.student.full_name}` : "Sin estudiante"}
                          {a.location ? ` · ${a.location}` : ""}
                          {a.modality ? ` · ${modalityLabel(a.modality)}` : ""}
                        </div>
                        {a.notes && <div className="mt-1 text-xs text-muted-foreground">{a.notes}</div>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${statusCls(a.status)}`}>{statusLabel(a.status)}</span>
                      <button onClick={() => setEditing({ ...a, scheduled_at: toLocalInput(a.scheduled_at), student_id: a.student_id || "" })} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><Edit3 className="h-4 w-4" /></button>
                      <button onClick={() => { if (confirm("¿Eliminar cita?")) delMut.mutate(a.id); }} className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && <ApptEditor initial={editing} students={students as any[]} onClose={() => setEditing(null)} onSave={(d: any) => saveMut.mutate(d)} saving={saveMut.isPending} />}
    </section>
  );
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function modalityLabel(m: string) { return m === "in_person" ? "Presencial" : m === "virtual" ? "Virtual" : "Teléfono"; }
function statusLabel(s: string) { return ({ scheduled: "Programada", completed: "Realizada", cancelled: "Cancelada", no_show: "No asistió" } as any)[s] ?? s; }
function statusCls(s: string) {
  return ({
    scheduled: "bg-blue-100 text-blue-700",
    completed: "bg-emerald-100 text-emerald-700",
    cancelled: "bg-muted text-muted-foreground",
    no_show: "bg-rose-100 text-rose-700",
  } as any)[s] ?? "bg-muted";
}

function ApptEditor({ initial, students, onClose, onSave, saving }: any) {
  const [form, setForm] = useState<any>({ ...initial });
  const setF = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-xl">{form.id ? "Editar cita" : "Nueva cita"}</h3>
          <button onClick={onClose}><X className="h-5 w-5" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Título" value={form.title} onChange={(v) => setF("title", v)} required className="col-span-2" />
          <div className="col-span-2">
            <label className="block text-xs font-medium text-muted-foreground">Estudiante (opcional)</label>
            <select value={form.student_id || ""} onChange={(e) => setF("student_id", e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="">— Sin estudiante —</option>
              {students.map((s: any) => <option key={s.id} value={s.id}>{s.full_name}{s.grade ? ` · ${s.grade}` : ""}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground">Fecha y hora</label>
            <input type="datetime-local" value={form.scheduled_at} onChange={(e) => setF("scheduled_at", e.target.value)} required className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </div>
          <Input label="Duración (min)" type="number" value={form.duration_minutes} onChange={(v) => setF("duration_minutes", Number(v))} />
          <Select label="Modalidad" value={form.modality} onChange={(v) => setF("modality", v)} options={[
            { value: "in_person", label: "Presencial" }, { value: "virtual", label: "Virtual" }, { value: "phone", label: "Teléfono" },
          ]} />
          <Select label="Estado" value={form.status} onChange={(v) => setF("status", v)} options={[
            { value: "scheduled", label: "Programada" }, { value: "completed", label: "Realizada" }, { value: "cancelled", label: "Cancelada" }, { value: "no_show", label: "No asistió" },
          ]} />
          <Input label="Lugar / enlace" value={form.location || ""} onChange={(v) => setF("location", v)} className="col-span-2" />
          <div className="col-span-2">
            <label className="block text-xs font-medium text-muted-foreground">Notas</label>
            <textarea value={form.notes || ""} onChange={(e) => setF("notes", e.target.value)} rows={3} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-md px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
          <button disabled={saving} onClick={() => {
            const iso = new Date(form.scheduled_at).toISOString();
            onSave({ ...form, scheduled_at: iso });
          }} className="rounded-md bg-[#3F7D6B] px-4 py-2 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
            {saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ====================== generic inputs ======================
type InputProps = { label: string; value: any; onChange: (v: string) => void; type?: string; required?: boolean; placeholder?: string; className?: string };
function Input({ label, value, onChange, type = "text", required, placeholder, className }: InputProps) {
  return (
    <div className={className}>
      <label className="block text-xs font-medium text-muted-foreground">{label}</label>
      <input type={type} value={value ?? ""} required={required} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
    </div>
  );
}
type SelectProps = { label: string; value: any; onChange: (v: string) => void; options: { value: string; label: string }[]; className?: string };
function Select({ label, value, onChange, options, className }: SelectProps) {
  return (
    <div className={className}>
      <label className="block text-xs font-medium text-muted-foreground">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

// ====================== TEACHER REFERRALS ======================
const REFERRAL_REASON_LABEL: Record<string, string> = {
  comportamiento_agresivo: "Comportamiento agresivo",
  desatencion: "Desatención",
  dificultades_aprendizaje: "Dificultades en el aprendizaje",
  otro: "Otro",
};

function ReferralsPanel() {
  const qc = useQueryClient();
  const listFn = useServerFn(listTenantTeacherReferrals);
  const respondFn = useServerFn(respondTeacherReferral);
  const { data = [], isLoading } = useQuery({ queryKey: ["tenant-teacher-referrals"], queryFn: () => listFn() });

  const [filter, setFilter] = useState<"all" | "pending" | "in_review" | "closed">("all");
  const filtered = useMemo(
    () => (filter === "all" ? (data as any[]) : (data as any[]).filter((r) => r.status === filter)),
    [data, filter],
  );

  const respondMut = useMutation({
    mutationFn: (d: any) => respondFn({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["tenant-teacher-referrals"] }); toast.success("Referimiento actualizado"); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Referimientos de docentes</h2>
          <p className="mt-1 text-sm text-muted-foreground">Casos enviados por profesores para acompañamiento psicológico.</p>
        </div>
        <div className="flex gap-1 rounded-md border border-emerald-900/10 bg-white p-1 text-xs">
          {(["all", "pending", "in_review", "closed"] as const).map((s) => (
            <button key={s} onClick={() => setFilter(s)}
              className={`rounded px-2.5 py-1 ${filter === s ? "bg-[#3F7D6B] text-white" : "text-muted-foreground hover:bg-muted"}`}>
              {s === "all" ? "Todos" : s === "pending" ? "Pendientes" : s === "in_review" ? "En revisión" : "Cerrados"}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-emerald-900/15 bg-white p-10 text-center text-sm text-muted-foreground">
          Sin referimientos para este filtro.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r: any) => (
            <ReferralCard key={r.id} r={r} onSave={(d) => respondMut.mutate({ ...d, id: r.id })} saving={respondMut.isPending} />
          ))}
        </div>
      )}
    </section>
  );
}

function ReferralCard({ r, onSave, saving }: { r: any; onSave: (d: { status: string; psychologist_notes: string }) => void; saving: boolean }) {
  const [status, setStatus] = useState(r.status);
  const [notes, setNotes] = useState(r.psychologist_notes ?? "");
  return (
    <article className="rounded-lg border border-emerald-900/10 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-medium">{r.student_name}</div>
          <div className="text-xs text-muted-foreground">
            {(r.grade_level || "—")}{r.section ? ` · Sección ${r.section}` : ""} · Referido por {r.teacher_name} · {new Date(r.created_at).toLocaleString()}
          </div>
        </div>
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
          {REFERRAL_REASON_LABEL[r.reason] ?? r.reason}
        </span>
      </div>
      <p className="mt-2 text-sm">{r.reason_description}</p>
      {(r.actions_taken || r.results_obtained) && (
        <div className="mt-2 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
          {r.actions_taken && <div><strong className="text-foreground">Acciones implementadas:</strong> {r.actions_taken}</div>}
          {r.results_obtained && <div><strong className="text-foreground">Resultados obtenidos:</strong> {r.results_obtained}</div>}
        </div>
      )}
      <div className="mt-3 grid gap-2 sm:grid-cols-[auto_1fr_auto] sm:items-end">
        <div>
          <label className="block text-xs font-medium text-muted-foreground">Estado</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}
            className="mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="pending">Pendiente</option>
            <option value="in_review">En revisión</option>
            <option value="closed">Cerrado</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground">Notas / respuesta al docente</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
        </div>
        <button disabled={saving} onClick={() => onSave({ status, psychologist_notes: notes })}
          className="rounded-md bg-[#3F7D6B] px-4 py-2 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
          {saving ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </article>
  );
}

// ====================== BUZÓN ANÓNIMO ======================
function InboxPanel() {
  const qc = useQueryClient();
  const listFn = useServerFn(listReports);
  const getFn = useServerFn(getReport);
  const statusFn = useServerFn(updateReportStatus);
  const postFn = useServerFn(postStaffMessage);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reply, setReply] = useState("");

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ["wb-reports"], queryFn: () => listFn(),
  });
  const { data: detail } = useQuery({
    queryKey: ["wb-report", selectedId], queryFn: () => getFn({ data: { id: selectedId! } }),
    enabled: !!selectedId,
  });

  const mStatus = useMutation({
    mutationFn: (p: any) => statusFn({ data: p }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wb-reports"] });
      qc.invalidateQueries({ queryKey: ["wb-report", selectedId] });
      toast.success("Estado actualizado");
    },
  });
  const mReply = useMutation({
    mutationFn: (msg: string) => postFn({ data: { report_id: selectedId!, message: msg } }),
    onSuccess: () => {
      setReply("");
      qc.invalidateQueries({ queryKey: ["wb-report", selectedId] });
      toast.success("Mensaje enviado al reportante");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const sevColor: Record<string, string> = {
    baja: "bg-slate-100 text-slate-700",
    media: "bg-amber-100 text-amber-800",
    alta: "bg-orange-100 text-orange-800",
    critica: "bg-rose-100 text-rose-800",
  };

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="rounded-lg border border-emerald-900/10 bg-white p-4">
        <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Reportes recibidos
        </div>
        {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> :
          reports.length === 0 ? <div className="text-sm text-muted-foreground py-4">Sin reportes.</div> : (
          <ul className="divide-y divide-emerald-900/5 max-h-[60vh] overflow-y-auto">
            {reports.map((r: any) => (
              <li key={r.id}>
                <button onClick={() => setSelectedId(r.id)}
                  className={`w-full text-left px-3 py-2.5 hover:bg-emerald-50/40 ${selectedId === r.id ? "bg-emerald-50" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{r.category}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${sevColor[r.severity] ?? "bg-muted"}`}>
                      {r.severity}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{r.status}</span>
                    <span>{new Date(r.created_at).toLocaleDateString("es-DO")}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-lg border border-emerald-900/10 bg-white p-5">
        {!detail ? (
          <div className="text-sm text-muted-foreground py-10 text-center">Selecciona un reporte para verlo.</div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <div className="text-xs text-muted-foreground">Categoría</div>
                <div className="font-medium capitalize">{detail.category}</div>
              </div>
              <select
                value={detail.status}
                onChange={(e) => mStatus.mutate({ id: detail.id, status: e.target.value })}
                className="rounded-md border border-input bg-background px-2 py-1 text-xs"
              >
                <option value="nuevo">Nuevo</option>
                <option value="en_revision">En revisión</option>
                <option value="en_intervencion">En intervención</option>
                <option value="derivado">Derivado</option>
                <option value="cerrado">Cerrado</option>
              </select>
            </div>

            <div className="rounded-md bg-emerald-50/40 border border-emerald-100 p-3">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Descripción del reportante ({detail.reporter_role})</div>
              <p className="mt-1 whitespace-pre-wrap text-sm">{detail.narrative}</p>
            </div>

            <div className="mt-5">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Hilo bidireccional</div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {detail.messages.length === 0 && <div className="text-xs text-muted-foreground">Sin mensajes aún.</div>}
                {detail.messages.map((m: any) => (
                  <div key={m.id} className={`rounded-md p-2.5 text-sm ${m.direction === "from_staff" ? "bg-emerald-50 border border-emerald-100" : "bg-muted"}`}>
                    <div className="text-[10px] uppercase text-muted-foreground mb-0.5">
                      {m.direction === "from_staff" ? "Equipo" : "Reportante anónimo"} · {new Date(m.created_at).toLocaleString("es-DO")}
                    </div>
                    <div className="whitespace-pre-wrap">{m.text}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); if (reply.trim()) mReply.mutate(reply.trim()); }} className="mt-3 flex flex-col gap-2">
                <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} maxLength={3000}
                  placeholder="Responder al reportante (se cifra)…"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                <button disabled={mReply.isPending || !reply.trim()}
                  className="self-end rounded-md bg-[#3F7D6B] px-4 py-2 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
                  {mReply.isPending ? "Enviando…" : "Enviar"}
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
