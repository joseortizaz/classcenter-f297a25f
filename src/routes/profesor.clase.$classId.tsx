import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import {
  getClassDetail, listAssignments, upsertAssignment,
  listGrades, setGrade, listAttendance, setAttendance,
  listMaterials, upsertMaterial, deleteMaterial, getMaterialSignedUrl,
} from "@/lib/academic.functions";
import {
  listSchedule, upsertSchedule, deleteSchedule,
  listRubrics, upsertRubric, deleteRubric,
  attendanceRangeReport, listSubmissions, getSubmissionSignedUrl,
} from "@/lib/teacher-extras.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ClipboardList, CheckCircle2, GraduationCap, Plus, BookOpen, Paperclip, Link2, Trash2, Download, CalendarDays, ListChecks, FileBarChart, Inbox } from "lucide-react";
import { ReportCardButton } from "@/components/report-card-button";

export const Route = createFileRoute("/profesor/clase/$classId")({
  head: () => ({ meta: [{ title: "Clase — Class Center" }] }),
  component: ClassDetail,
});

type Tab = "aula" | "cronograma" | "asistencia" | "reporte" | "tareas" | "rubricas" | "calificaciones";

function ClassDetail() {
  const { classId } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);
  const [tab, setTab] = useState<Tab>("aula");

  const fnDetail = useServerFn(getClassDetail);
  const { data } = useQuery({
    queryKey: ["class-detail", classId],
    queryFn: () => fnDetail({ data: { class_id: classId } }),
    enabled: !!user,
  });

  return (
    <AppShell
      title={data?.class?.name ?? "Clase"}
      subtitle={data ? `${data.class.subjects?.name ?? ""} · ${data.class.grade_level}${data.class.section ? " · " + data.class.section : ""}` : ""}
      back="/profesor"
    >
      <div className="mb-6 flex gap-2 overflow-x-auto border-b border-border">
        {[
          { id: "aula" as const, label: "Aula virtual", icon: BookOpen },
          { id: "cronograma" as const, label: "Cronograma", icon: CalendarDays },
          { id: "asistencia" as const, label: "Asistencia", icon: CheckCircle2 },
          { id: "reporte" as const, label: "Reporte asistencia", icon: FileBarChart },
          { id: "tareas" as const, label: "Tareas", icon: ClipboardList },
          { id: "rubricas" as const, label: "Rúbricas", icon: ListChecks },
          { id: "calificaciones" as const, label: "Calificaciones", icon: GraduationCap },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm ${
              tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {!data ? (
        <div className="text-muted-foreground">Cargando…</div>
      ) : (
        <>
          {tab === "aula" && <MaterialsTab classId={classId} canEdit />}
          {tab === "cronograma" && <ScheduleTab classId={classId} />}
          {tab === "asistencia" && <AttendanceTab classId={classId} students={data.students} />}
          {tab === "reporte" && <AttendanceReportTab classId={classId} />}
          {tab === "tareas" && <AssignmentsTab classId={classId} />}
          {tab === "rubricas" && <RubricsTab classId={classId} />}
          {tab === "calificaciones" && <GradesTab classId={classId} students={data.students} />}
        </>
      )}
    </AppShell>
  );
}

// ===== Attendance =====
function AttendanceTab({ classId, students }: { classId: string; students: { id: string; full_name: string | null }[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const qc = useQueryClient();
  const fnList = useServerFn(listAttendance);
  const fnSet = useServerFn(setAttendance);
  const { data: rows = [] } = useQuery({
    queryKey: ["att", classId, date],
    queryFn: () => fnList({ data: { class_id: classId, date } }),
  });
  const mut = useMutation({
    mutationFn: (v: { student_id: string; status: "present" | "absent" | "late" | "excused" }) =>
      fnSet({ data: { class_id: classId, date, ...v } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["att", classId, date] }),
    onError: (e: any) => toast.error(e.message),
  });
  const byStudent = new Map(rows.map((r: any) => [r.student_id, r.status]));
  const STATUSES: { id: "present" | "absent" | "late" | "excused"; label: string; cls: string }[] = [
    { id: "present", label: "Presente", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" },
    { id: "late", label: "Tarde", cls: "bg-amber-100 text-amber-800 border-amber-200" },
    { id: "absent", label: "Ausente", cls: "bg-rose-100 text-rose-700 border-rose-200" },
    { id: "excused", label: "Justificado", cls: "bg-sky-100 text-sky-700 border-sky-200" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label className="text-sm text-muted-foreground">Fecha</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm" />
      </div>
      {students.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-muted-foreground">
          Aún no hay estudiantes matriculados.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border">
          {students.map((s) => {
            const current = byStudent.get(s.id);
            return (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-b-0">
                <div className="font-medium">{s.full_name ?? "—"}</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {STATUSES.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => mut.mutate({ student_id: s.id, status: st.id })}
                      className={`rounded-full border px-2.5 py-1 text-xs transition ${current === st.id ? st.cls : "border-border text-muted-foreground hover:bg-muted"}`}
                    >
                      {st.label}
                    </button>
                  ))}
                  <ReportCardButton studentId={s.id} label="Boletín" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ===== Assignments =====
function AssignmentsTab({ classId }: { classId: string }) {
  const qc = useQueryClient();
  const fnList = useServerFn(listAssignments);
  const fnUpsert = useServerFn(upsertAssignment);
  const { data: rows = [] } = useQuery({
    queryKey: ["assignments", classId],
    queryFn: () => fnList({ data: { class_id: classId } }),
  });
  const [form, setForm] = useState({ title: "", description: "", due_date: "", max_score: 100 });
  const mut = useMutation({
    mutationFn: () => fnUpsert({ data: { class_id: classId, ...form } as any }),
    onSuccess: () => {
      toast.success("Tarea creada");
      setForm({ title: "", description: "", due_date: "", max_score: 100 });
      qc.invalidateQueries({ queryKey: ["assignments", classId] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,320px]">
      <div className="space-y-3">
        {rows.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-muted-foreground">
            Aún no has creado tareas.
          </div>
        )}
        {rows.map((a: any) => (
          <div key={a.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-semibold">{a.title}</div>
              <div className="text-xs text-muted-foreground">
                {a.due_date ? `Entrega: ${a.due_date}` : "Sin fecha"} · {a.max_score} pts
              </div>
            </div>
            {a.description && <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => { e.preventDefault(); mut.mutate(); }}
        className="space-y-3 rounded-xl border border-border bg-card p-4"
      >
        <div className="flex items-center gap-2 font-semibold"><Plus className="h-4 w-4" /> Nueva tarea</div>
        <Input label="Título" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required />
        <Input label="Descripción" value={form.description} onChange={(v) => setForm({ ...form, description: v })} textarea />
        <div className="grid grid-cols-2 gap-2">
          <Input label="Fecha entrega" type="date" value={form.due_date} onChange={(v) => setForm({ ...form, due_date: v })} />
          <Input label="Puntaje máx" type="number" value={String(form.max_score)} onChange={(v) => setForm({ ...form, max_score: Number(v) || 0 })} />
        </div>
        <button disabled={mut.isPending} className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
          {mut.isPending ? "Guardando…" : "Crear tarea"}
        </button>
      </form>
    </div>
  );
}

function Input({ label, value, onChange, type = "text", required, textarea }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean; textarea?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
      {textarea ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={3}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} type={type} required={required}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
      )}
    </label>
  );
}

// ===== Grades matrix =====
function GradesTab({ classId, students }: { classId: string; students: { id: string; full_name: string | null }[] }) {
  const fnList = useServerFn(listAssignments);
  const { data: assignments = [] } = useQuery({
    queryKey: ["assignments", classId],
    queryFn: () => fnList({ data: { class_id: classId } }),
  });
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => { if (!pick && assignments.length) setPick(assignments[0].id); }, [assignments, pick]);

  if (!assignments.length) {
    return <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-muted-foreground">Crea una tarea primero.</div>;
  }
  return (
    <div className="space-y-4">
      <select value={pick ?? ""} onChange={(e) => setPick(e.target.value)}
        className="rounded-md border border-border bg-background px-3 py-2 text-sm">
        {assignments.map((a: any) => <option key={a.id} value={a.id}>{a.title} ({a.max_score} pts)</option>)}
      </select>
      {pick && <GradeEditor assignmentId={pick} maxScore={assignments.find((a: any) => a.id === pick)?.max_score ?? 100} students={students} />}
    </div>
  );
}

function GradeEditor({ assignmentId, maxScore, students }: { assignmentId: string; maxScore: number; students: { id: string; full_name: string | null }[] }) {
  const qc = useQueryClient();
  const fnList = useServerFn(listGrades);
  const fnSet = useServerFn(setGrade);
  const { data: grades = [] } = useQuery({
    queryKey: ["grades", assignmentId],
    queryFn: () => fnList({ data: { assignment_id: assignmentId } }),
  });
  const mut = useMutation({
    mutationFn: (v: { student_id: string; score: number; comment?: string }) =>
      fnSet({ data: { assignment_id: assignmentId, ...v } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["grades", assignmentId] }); toast.success("Nota guardada"); },
    onError: (e: any) => toast.error(e.message),
  });
  const byStudent = new Map(grades.map((g: any) => [g.student_id, g]));

  return (
    <div className="overflow-hidden rounded-xl border border-border">
      {students.map((s) => {
        const g = byStudent.get(s.id) as any;
        return (
          <RowGrade key={s.id} student={s} maxScore={maxScore} initial={g?.score ?? ""} initialComment={g?.comment ?? ""}
            onSave={(score, comment) => mut.mutate({ student_id: s.id, score, comment })} />
        );
      })}
    </div>
  );
}

function RowGrade({ student, maxScore, initial, initialComment, onSave }: {
  student: { id: string; full_name: string | null }; maxScore: number; initial: number | ""; initialComment: string;
  onSave: (s: number, c: string) => void;
}) {
  const [score, setScore] = useState<string>(initial === "" ? "" : String(initial));
  const [comment, setComment] = useState(initialComment);
  useEffect(() => { setScore(initial === "" ? "" : String(initial)); setComment(initialComment); }, [initial, initialComment]);
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
      <div className="min-w-[160px] flex-1 font-medium">{student.full_name ?? "—"}</div>
      <input type="number" value={score} onChange={(e) => setScore(e.target.value)} max={maxScore} min={0}
        className="w-20 rounded-md border border-border bg-background px-2 py-1 text-sm" placeholder="—" />
      <span className="text-xs text-muted-foreground">/ {maxScore}</span>
      <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Comentario opcional"
        className="min-w-[180px] flex-1 rounded-md border border-border bg-background px-2 py-1 text-sm" />
      <button onClick={() => onSave(Number(score) || 0, comment)}
        className="rounded-md border border-border px-3 py-1 text-xs hover:bg-muted">Guardar</button>
    </div>
  );
}

// ===== Aula Virtual (Materials) =====
export function MaterialsTab({ classId, canEdit }: { classId: string; canEdit?: boolean }) {
  const qc = useQueryClient();
  const fnList = useServerFn(listMaterials);
  const fnUpsert = useServerFn(upsertMaterial);
  const fnDelete = useServerFn(deleteMaterial);
  const fnSigned = useServerFn(getMaterialSignedUrl);

  const { data: rows = [] } = useQuery({
    queryKey: ["materials", classId],
    queryFn: () => fnList({ data: { class_id: classId } }),
  });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "", description: "", content: "", external_url: "",
    attachment_path: "", attachment_name: "", attachment_mime: "", attachment_size: 0,
    published: true,
  });
  const [uploading, setUploading] = useState(false);

  const reset = () => setForm({
    title: "", description: "", content: "", external_url: "",
    attachment_path: "", attachment_name: "", attachment_mime: "", attachment_size: 0,
    published: true,
  });

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "bin";
      const path = `${classId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("class-materials").upload(path, file, {
        contentType: file.type, upsert: false,
      });
      if (error) throw error;
      setForm((f) => ({
        ...f,
        attachment_path: path,
        attachment_name: file.name,
        attachment_mime: file.type,
        attachment_size: file.size,
      }));
      toast.success("Archivo subido");
    } catch (e: any) {
      toast.error(e.message ?? "Error al subir");
    } finally {
      setUploading(false);
    }
  }

  const mut = useMutation({
    mutationFn: () => fnUpsert({ data: { class_id: classId, ...form } as any }),
    onSuccess: () => {
      toast.success("Material publicado");
      reset(); setOpen(false);
      qc.invalidateQueries({ queryKey: ["materials", classId] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: (id: string) => fnDelete({ data: { id } }),
    onSuccess: () => { toast.success("Eliminado"); qc.invalidateQueries({ queryKey: ["materials", classId] }); },
    onError: (e: any) => toast.error(e.message),
  });

  async function openAttachment(path: string) {
    try {
      const { url } = await fnSigned({ data: { path } });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e: any) {
      toast.error(e.message ?? "No se pudo abrir");
    }
  }

  return (
    <div className="space-y-4">
      {canEdit && (
        <div className="flex justify-end">
          <button onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            <Plus className="h-4 w-4" /> {open ? "Cerrar" : "Nuevo material"}
          </button>
        </div>
      )}

      {canEdit && open && (
        <form
          onSubmit={(e) => { e.preventDefault(); if (!form.title.trim()) return toast.error("Título requerido"); mut.mutate(); }}
          className="space-y-3 rounded-xl border border-border bg-card p-4"
        >
          <Input label="Título" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required />
          <Input label="Descripción breve" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
          <Input label="Contenido / instrucciones" value={form.content} onChange={(v) => setForm({ ...form, content: v })} textarea />
          <Input label="Enlace externo (YouTube, Drive, etc.)" value={form.external_url} onChange={(v) => setForm({ ...form, external_url: v })} />
          <div>
            <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Archivo adjunto</span>
            <input type="file" disabled={uploading}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
              className="block w-full text-sm" />
            {form.attachment_name && (
              <div className="mt-2 inline-flex items-center gap-2 rounded-md bg-muted px-2 py-1 text-xs">
                <Paperclip className="h-3.5 w-3.5" /> {form.attachment_name}
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} />
            Publicar inmediatamente
          </label>
          <button disabled={mut.isPending || uploading}
            className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
            {mut.isPending ? "Guardando…" : "Publicar material"}
          </button>
        </form>
      )}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center text-muted-foreground">
          {canEdit ? "Aún no has publicado materiales para esta clase." : "El profesor aún no ha publicado materiales."}
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((m: any) => (
            <div key={m.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-primary" />
                    <h3 className="font-semibold">{m.title}</h3>
                    {!m.published && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Borrador</span>}
                  </div>
                  {m.description && <p className="mt-1 text-sm text-muted-foreground">{m.description}</p>}
                  {m.content && <p className="mt-2 whitespace-pre-wrap text-sm">{m.content}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {m.external_url && (
                      <a href={m.external_url} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted">
                        <Link2 className="h-3.5 w-3.5" /> Abrir enlace
                      </a>
                    )}
                    {m.attachment_path && (
                      <button onClick={() => openAttachment(m.attachment_path)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted">
                        <Download className="h-3.5 w-3.5" /> {m.attachment_name ?? "Descargar"}
                      </button>
                    )}
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground">
                    {new Date(m.created_at).toLocaleString("es-DO")}
                  </div>
                </div>
                {canEdit && (
                  <button onClick={() => { if (confirm("¿Eliminar este material?")) del.mutate(m.id); }}
                    className="rounded-md border border-border p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
