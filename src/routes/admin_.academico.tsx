import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import {
  listPeriods, upsertPeriod, listSubjects, upsertSubject,
  listClasses, upsertClass, listTenantPeople,
  enrollStudent, unenrollStudent, linkParentStudent, getClassDetail,
} from "@/lib/academic.functions";
import { toast } from "sonner";
import { Plus, UserPlus, X } from "lucide-react";
import { ReportCardButton } from "@/components/report-card-button";

export const Route = createFileRoute("/admin_/academico")({
  head: () => ({ meta: [{ title: "Académico — Admin" }] }),
  component: AdminAcademico,
});

type Tab = "periodos" | "asignaturas" | "clases" | "vinculos";

function AdminAcademico() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);
  useEffect(() => {
    if (!user) return;
    supabase.rpc("is_super_admin", { _user_id: user.id }).then(({ data }) => {
      if (data) navigate({ to: "/admin/inquilinos", replace: true });
    });
  }, [user, navigate]);
  const [tab, setTab] = useState<Tab>("clases");

  const TABS: { id: Tab; label: string }[] = [
    { id: "clases", label: "Clases" },
    { id: "asignaturas", label: "Asignaturas" },
    { id: "periodos", label: "Períodos" },
    { id: "vinculos", label: "Vínculos padre-hijo" },
  ];

  return (
    <AppShell title="Gestión académica" subtitle="Períodos, asignaturas, clases y matrículas." back="/admin">
      <div className="mb-6 flex flex-wrap gap-2 border-b border-border">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === "clases" && <ClassesPanel />}
      {tab === "asignaturas" && <SubjectsPanel />}
      {tab === "periodos" && <PeriodsPanel />}
      {tab === "vinculos" && <ParentLinksPanel />}
    </AppShell>
  );
}

// ===== Periods =====
function PeriodsPanel() {
  const qc = useQueryClient();
  const fn = useServerFn(listPeriods);
  const fnUp = useServerFn(upsertPeriod);
  const { data = [] } = useQuery({ queryKey: ["periods"], queryFn: () => fn() });
  const [form, setForm] = useState({ name: "", start_date: "", end_date: "", is_active: true });
  const mut = useMutation({
    mutationFn: () => fnUp({ data: form as any }),
    onSuccess: () => { toast.success("Período guardado"); setForm({ name: "", start_date: "", end_date: "", is_active: true }); qc.invalidateQueries({ queryKey: ["periods"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,360px]">
      <div className="space-y-2">
        {data.map((p: any) => (
          <div key={p.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3">
            <div>
              <div className="font-medium">{p.name}</div>
              <div className="text-xs text-muted-foreground">{p.start_date} → {p.end_date}</div>
            </div>
            {p.is_active && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">Activo</span>}
          </div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }}
        className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="flex items-center gap-2 font-semibold"><Plus className="h-4 w-4" /> Nuevo período</div>
        <Field label="Nombre"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inp} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Inicio"><input type="date" required value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className={inp} /></Field>
          <Field label="Fin"><input type="date" required value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className={inp} /></Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
          Marcar como activo
        </label>
        <button className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">Guardar</button>
      </form>
    </div>
  );
}

// ===== Subjects =====
function SubjectsPanel() {
  const qc = useQueryClient();
  const fn = useServerFn(listSubjects);
  const fnUp = useServerFn(upsertSubject);
  const { data = [] } = useQuery({ queryKey: ["subjects"], queryFn: () => fn() });
  const [form, setForm] = useState({ name: "", code: "", description: "" });
  const mut = useMutation({
    mutationFn: () => fnUp({ data: form as any }),
    onSuccess: () => { toast.success("Asignatura guardada"); setForm({ name: "", code: "", description: "" }); qc.invalidateQueries({ queryKey: ["subjects"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,320px]">
      <div className="space-y-2">
        {data.map((s: any) => (
          <div key={s.id} className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3">
            <div className="font-medium">{s.name}</div>
            {s.code && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">{s.code}</span>}
          </div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }}
        className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="flex items-center gap-2 font-semibold"><Plus className="h-4 w-4" /> Nueva asignatura</div>
        <Field label="Nombre"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inp} /></Field>
        <Field label="Código"><input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className={inp} /></Field>
        <Field label="Descripción"><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inp} /></Field>
        <button className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">Guardar</button>
      </form>
    </div>
  );
}

// ===== Classes =====
function ClassesPanel() {
  const qc = useQueryClient();
  const fn = useServerFn(listClasses);
  const fnUp = useServerFn(upsertClass);
  const fnSubs = useServerFn(listSubjects);
  const fnPer = useServerFn(listPeriods);
  const fnTeachers = useServerFn(listTenantPeople);
  const { data: classes = [] } = useQuery({ queryKey: ["classes"], queryFn: () => fn() });
  const { data: subjects = [] } = useQuery({ queryKey: ["subjects"], queryFn: () => fnSubs() });
  const { data: periods = [] } = useQuery({ queryKey: ["periods"], queryFn: () => fnPer() });
  const { data: teachers = [] } = useQuery({ queryKey: ["people", "teacher"], queryFn: () => fnTeachers({ data: { role: "teacher" } }) });
  const activePeriod = periods.find((p: any) => p.is_active);
  const [form, setForm] = useState({ subject_id: "", period_id: "", teacher_id: "", grade_level: "", section: "", name: "" });
  useEffect(() => { if (activePeriod && !form.period_id) setForm((f) => ({ ...f, period_id: activePeriod.id })); }, [activePeriod, form.period_id]);
  const mut = useMutation({
    mutationFn: () => fnUp({ data: form as any }),
    onSuccess: () => { toast.success("Clase guardada"); setForm({ subject_id: "", period_id: activePeriod?.id ?? "", teacher_id: "", grade_level: "", section: "", name: "" }); qc.invalidateQueries({ queryKey: ["classes"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1fr,360px]">
        <div className="space-y-2">
          {classes.length === 0 && <div className="text-sm text-muted-foreground">Aún no hay clases creadas.</div>}
          {classes.map((c: any) => (
            <div key={c.id} className="rounded-lg border border-border bg-card">
              <button onClick={() => setExpanded(expanded === c.id ? null : c.id)} className="flex w-full items-center justify-between px-4 py-3 text-left">
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div className="text-xs text-muted-foreground">{c.subjects?.name} · {c.grade_level}{c.section ? ` · ${c.section}` : ""}</div>
                </div>
                <span className="text-xs text-muted-foreground">{expanded === c.id ? "Ocultar" : "Matrícula"}</span>
              </button>
              {expanded === c.id && <RosterPanel classId={c.id} />}
            </div>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }}
          className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 font-semibold"><Plus className="h-4 w-4" /> Nueva clase</div>
          <Field label="Asignatura">
            <select required value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })} className={inp}>
              <option value="">—</option>
              {subjects.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Período">
            <select required value={form.period_id} onChange={(e) => setForm({ ...form, period_id: e.target.value })} className={inp}>
              <option value="">—</option>
              {periods.map((p: any) => <option key={p.id} value={p.id}>{p.name}{p.is_active ? " (activo)" : ""}</option>)}
            </select>
          </Field>
          <Field label="Profesor titular">
            <select value={form.teacher_id} onChange={(e) => setForm({ ...form, teacher_id: e.target.value })} className={inp}>
              <option value="">Sin asignar</option>
              {teachers.map((t: any) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Grado"><input required value={form.grade_level} onChange={(e) => setForm({ ...form, grade_level: e.target.value })} className={inp} placeholder="6° Primaria" /></Field>
            <Field label="Sección"><input value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} className={inp} placeholder="A" /></Field>
          </div>
          <Field label="Nombre de la clase"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inp} placeholder="Matemática 6A" /></Field>
          <button className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">Crear</button>
        </form>
      </div>
    </div>
  );
}

function RosterPanel({ classId }: { classId: string }) {
  const qc = useQueryClient();
  const fnDetail = useServerFn(getClassDetail);
  const fnStudents = useServerFn(listTenantPeople);
  const fnEnroll = useServerFn(enrollStudent);
  const fnUnenroll = useServerFn(unenrollStudent);
  const { data } = useQuery({ queryKey: ["class-roster", classId], queryFn: () => fnDetail({ data: { class_id: classId } }) });
  const { data: students = [] } = useQuery({ queryKey: ["people", "student"], queryFn: () => fnStudents({ data: { role: "student" } }) });
  const enrolled = new Set((data?.students ?? []).map((s: any) => s.id));
  const candidates = students.filter((s: any) => !enrolled.has(s.id));
  const [pick, setPick] = useState("");
  const enrollM = useMutation({
    mutationFn: (sid: string) => fnEnroll({ data: { class_id: classId, student_id: sid } }),
    onSuccess: () => { toast.success("Matriculado"); setPick(""); qc.invalidateQueries({ queryKey: ["class-roster", classId] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const unM = useMutation({
    mutationFn: (sid: string) => fnUnenroll({ data: { class_id: classId, student_id: sid } }),
    onSuccess: () => { toast.success("Eliminado"); qc.invalidateQueries({ queryKey: ["class-roster", classId] }); },
    onError: (e: any) => toast.error(e.message),
  });
  return (
    <div className="border-t border-border p-4">
      <div className="mb-3 flex items-end gap-2">
        <Field label="Agregar estudiante">
          <select value={pick} onChange={(e) => setPick(e.target.value)} className={inp}>
            <option value="">Selecciona…</option>
            {candidates.map((s: any) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
        </Field>
        <button disabled={!pick} onClick={() => enrollM.mutate(pick)}
          className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
          <UserPlus className="mr-1 inline h-4 w-4" /> Añadir
        </button>
      </div>
      <div className="space-y-1">
        {(data?.students ?? []).length === 0 && <div className="text-sm text-muted-foreground">Sin estudiantes matriculados.</div>}
        {(data?.students ?? []).map((s: any) => (
          <div key={s.id} className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm">
            <span className="flex-1">{s.full_name}</span>
            <ReportCardButton studentId={s.id} label="Boletín" />
            <button onClick={() => unM.mutate(s.id)} className="text-muted-foreground hover:text-destructive"><X className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ===== Parent links =====
function ParentLinksPanel() {
  const qc = useQueryClient();
  const fnPeople = useServerFn(listTenantPeople);
  const fnLink = useServerFn(linkParentStudent);
  const { data: parents = [] } = useQuery({ queryKey: ["people", "parent"], queryFn: () => fnPeople({ data: { role: "parent" } }) });
  const { data: students = [] } = useQuery({ queryKey: ["people", "student"], queryFn: () => fnPeople({ data: { role: "student" } }) });
  const [form, setForm] = useState({ parent_id: "", student_id: "", relationship: "" });
  const mut = useMutation({
    mutationFn: () => fnLink({ data: form }),
    onSuccess: () => { toast.success("Vínculo creado"); setForm({ parent_id: "", student_id: "", relationship: "" }); qc.invalidateQueries(); },
    onError: (e: any) => toast.error(e.message),
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="max-w-xl space-y-3 rounded-xl border border-border bg-card p-5">
      <p className="text-sm text-muted-foreground">Asocia una cuenta de padre/madre con una cuenta de estudiante para que pueda ver su información.</p>
      <Field label="Padre / Madre">
        <select required value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })} className={inp}>
          <option value="">—</option>
          {parents.map((p: any) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
        </select>
      </Field>
      <Field label="Estudiante">
        <select required value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} className={inp}>
          <option value="">—</option>
          {students.map((s: any) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
        </select>
      </Field>
      <Field label="Relación (opcional)">
        <input value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} placeholder="Madre, Padre, Tutor…" className={inp} />
      </Field>
      <button className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">Vincular</button>
    </form>
  );
}

const inp = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
