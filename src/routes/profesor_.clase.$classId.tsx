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
  listQualitativeComments, upsertQualitativeComment,
} from "@/lib/teacher-extras.functions";
import { listPeriods } from "@/lib/academic.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ClipboardList, CheckCircle2, GraduationCap, Plus, BookOpen, Paperclip, Link2, Trash2, Download, CalendarDays, ListChecks, FileBarChart, Inbox, MessageSquareQuote } from "lucide-react";
import { ReportCardButton } from "@/components/report-card-button";

export const Route = createFileRoute("/profesor_/clase/$classId")({
  head: () => ({ meta: [{ title: "Clase — Class Center" }] }),
  component: ClassDetail,
});

type Tab = "aula" | "cronograma" | "asistencia" | "reporte" | "tareas" | "rubricas" | "calificaciones" | "comentarios";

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
          { id: "comentarios" as const, label: "Comentarios (boletín)", icon: MessageSquareQuote },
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
          {tab === "comentarios" && <QualitativeCommentsTab classId={classId} />}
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
          <AssignmentCard key={a.id} assignment={a} />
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

// ===== Assignment card with submissions viewer =====
const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

function AssignmentCard({ assignment }: { assignment: any }) {
  const [open, setOpen] = useState(false);
  const fnSubs = useServerFn(listSubmissions);
  const fnSigned = useServerFn(getSubmissionSignedUrl);
  const { data: subs = [] } = useQuery({
    queryKey: ["submissions", assignment.id],
    queryFn: () => fnSubs({ data: { assignment_id: assignment.id } }),
    enabled: open,
  });
  async function openFile(path: string) {
    try {
      const { url } = await fnSigned({ data: { path } });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e: any) { toast.error(e.message); }
  }
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold">{assignment.title}</div>
        <div className="text-xs text-muted-foreground">
          {assignment.due_date ? `Entrega: ${assignment.due_date}` : "Sin fecha"} · {assignment.max_score} pts
        </div>
      </div>
      {assignment.description && <p className="mt-1 text-sm text-muted-foreground">{assignment.description}</p>}
      <button onClick={() => setOpen((v) => !v)}
        className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted">
        <Inbox className="h-3.5 w-3.5" /> {open ? "Ocultar entregas" : "Ver entregas"}
        {subs.length ? <span className="rounded-full bg-primary/10 px-1.5 text-primary">{subs.length}</span> : null}
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {subs.length === 0 && <div className="text-xs text-muted-foreground">Aún no hay entregas.</div>}
          {subs.map((s: any) => (
            <div key={s.id} className="rounded-md border border-border bg-background p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium">{s.student_name ?? s.student_id}</div>
                <div className="text-xs text-muted-foreground">
                  {new Date(s.submitted_at).toLocaleString("es-DO")}
                  {s.is_late && <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-rose-700">Tarde</span>}
                </div>
              </div>
              {s.content && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{s.content}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {s.external_url && (
                  <a href={s.external_url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">
                    <Link2 className="h-3 w-3" /> Enlace
                  </a>
                )}
                {s.attachment_path && (
                  <button onClick={() => openFile(s.attachment_path)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">
                    <Download className="h-3 w-3" /> {s.attachment_name ?? "Archivo"}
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

// ===== Schedule =====
function ScheduleTab({ classId }: { classId: string }) {
  const qc = useQueryClient();
  const fnList = useServerFn(listSchedule);
  const fnSave = useServerFn(upsertSchedule);
  const fnDel = useServerFn(deleteSchedule);
  const { data: rows = [] } = useQuery({
    queryKey: ["schedule", classId],
    queryFn: () => fnList({ data: { class_id: classId } }),
  });
  const [form, setForm] = useState({ weekday: 0, start_time: "08:00", end_time: "09:00", topic: "", room: "" });
  const save = useMutation({
    mutationFn: () => fnSave({ data: { class_id: classId, ...form } as any }),
    onSuccess: () => {
      toast.success("Horario guardado");
      setForm({ weekday: 0, start_time: "08:00", end_time: "09:00", topic: "", room: "" });
      qc.invalidateQueries({ queryKey: ["schedule", classId] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: (id: string) => fnDel({ data: { id } }),
    onSuccess: () => { toast.success("Eliminado"); qc.invalidateQueries({ queryKey: ["schedule", classId] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const byDay = useMemo(() => {
    const m = new Map<number, any[]>();
    (rows as any[]).forEach((r) => { const k = r.weekday; if (!m.has(k)) m.set(k, []); m.get(k)!.push(r); });
    return m;
  }, [rows]);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,320px]">
      <div className="space-y-3">
        {WEEKDAYS.map((d, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-4">
            <div className="mb-2 font-semibold">{d}</div>
            {!byDay.get(i)?.length && <div className="text-xs text-muted-foreground">Sin sesiones programadas.</div>}
            <div className="space-y-2">
              {byDay.get(i)?.sort((a, b) => a.start_time.localeCompare(b.start_time)).map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 text-sm">
                  <div>
                    <span className="font-medium">{r.start_time.slice(0,5)} – {r.end_time.slice(0,5)}</span>
                    {r.topic && <span className="ml-2 text-muted-foreground">· {r.topic}</span>}
                    {r.room && <span className="ml-2 text-xs text-muted-foreground">Aula {r.room}</span>}
                  </div>
                  <button onClick={() => { if (confirm("¿Eliminar?")) del.mutate(r.id); }}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}
        className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="flex items-center gap-2 font-semibold"><Plus className="h-4 w-4" /> Añadir sesión</div>
        <label className="block">
          <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Día</span>
          <select value={form.weekday} onChange={(e) => setForm({ ...form, weekday: Number(e.target.value) })}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
            {WEEKDAYS.map((d, i) => <option key={i} value={i}>{d}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Input label="Inicio" type="time" value={form.start_time} onChange={(v) => setForm({ ...form, start_time: v })} required />
          <Input label="Fin" type="time" value={form.end_time} onChange={(v) => setForm({ ...form, end_time: v })} required />
        </div>
        <Input label="Tema / contenido" value={form.topic} onChange={(v) => setForm({ ...form, topic: v })} />
        <Input label="Aula" value={form.room} onChange={(v) => setForm({ ...form, room: v })} />
        <button disabled={save.isPending}
          className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
          {save.isPending ? "Guardando…" : "Añadir"}
        </button>
      </form>
    </div>
  );
}

// ===== Attendance range report =====
function AttendanceReportTab({ classId }: { classId: string }) {
  const today = new Date();
  const ago = new Date(); ago.setDate(today.getDate() - 30);
  const [start, setStart] = useState(ago.toISOString().slice(0,10));
  const [end, setEnd] = useState(today.toISOString().slice(0,10));
  const fnRep = useServerFn(attendanceRangeReport);
  const { data, refetch, isFetching } = useQuery({
    queryKey: ["att-report", classId, start, end],
    queryFn: () => fnRep({ data: { class_id: classId, start_date: start, end_date: end } }),
  });

  function exportCSV() {
    if (!data) return;
    const header = ["Estudiante","Presente","Tarde","Ausente","Justificado","Total","% Asistencia"];
    const rows = data.students.map((s: any) => [
      s.full_name ?? "", s.present, s.late, s.absent, s.excused, s.total, s.rate ?? "",
    ]);
    const csv = "\ufeff" + [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g,'""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `asistencia_${start}_${end}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Input label="Desde" type="date" value={start} onChange={setStart} />
        <Input label="Hasta" type="date" value={end} onChange={setEnd} />
        <button onClick={() => refetch()}
          className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
          Actualizar
        </button>
        <button onClick={exportCSV} disabled={!data}
          className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">
          <Download className="h-4 w-4" /> Exportar CSV
        </button>
      </div>
      {isFetching ? (
        <div className="text-muted-foreground">Cargando…</div>
      ) : !data || data.students.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-muted-foreground">
          Sin datos en el rango seleccionado.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Estudiante</th>
                <th className="px-3 py-2">Presente</th>
                <th className="px-3 py-2">Tarde</th>
                <th className="px-3 py-2">Ausente</th>
                <th className="px-3 py-2">Justificado</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">% Asistencia</th>
              </tr>
            </thead>
            <tbody>
              {data.students.map((s: any) => (
                <tr key={s.id} className="border-t border-border">
                  <td className="px-3 py-2 font-medium">{s.full_name ?? "—"}</td>
                  <td className="px-3 py-2 text-emerald-700">{s.present}</td>
                  <td className="px-3 py-2 text-amber-700">{s.late}</td>
                  <td className="px-3 py-2 text-rose-700">{s.absent}</td>
                  <td className="px-3 py-2 text-sky-700">{s.excused}</td>
                  <td className="px-3 py-2">{s.total}</td>
                  <td className={`px-3 py-2 font-semibold ${s.rate != null && s.rate < 85 ? "text-rose-700" : ""}`}>
                    {s.rate == null ? "—" : `${s.rate}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ===== Rubrics =====
function RubricsTab({ classId }: { classId: string }) {
  const qc = useQueryClient();
  const fnList = useServerFn(listRubrics);
  const fnSave = useServerFn(upsertRubric);
  const fnDel = useServerFn(deleteRubric);
  const fnAssignments = useServerFn(listAssignments);
  const { data: rows = [] } = useQuery({
    queryKey: ["rubrics", classId],
    queryFn: () => fnList({ data: { class_id: classId } }),
  });
  const { data: assignments = [] } = useQuery({
    queryKey: ["assignments", classId],
    queryFn: () => fnAssignments({ data: { class_id: classId } }),
  });

  const empty = { id: undefined as string | undefined, name: "", description: "", assignment_id: "", criteria: [{ label: "", description: "", max_points: 10 }] };
  const [form, setForm] = useState<any>(empty);

  const save = useMutation({
    mutationFn: () => fnSave({ data: { class_id: classId, ...form } as any }),
    onSuccess: () => { toast.success("Rúbrica guardada"); setForm(empty); qc.invalidateQueries({ queryKey: ["rubrics", classId] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: (id: string) => fnDel({ data: { id } }),
    onSuccess: () => { toast.success("Eliminada"); qc.invalidateQueries({ queryKey: ["rubrics", classId] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,380px]">
      <div className="space-y-3">
        {rows.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-muted-foreground">
            Aún no has creado rúbricas.
          </div>
        )}
        {(rows as any[]).map((r) => {
          const total = (r.rubric_criteria ?? []).reduce((s: number, c: any) => s + Number(c.max_points), 0);
          const linkedTitle = (assignments as any[]).find((a) => a.id === r.assignment_id)?.title;
          return (
            <div key={r.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">{r.name}</div>
                  {linkedTitle && <div className="text-xs text-muted-foreground">Tarea: {linkedTitle}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Total: {total} pts</span>
                  <button onClick={() => setForm({
                    id: r.id, name: r.name, description: r.description ?? "",
                    assignment_id: r.assignment_id ?? "",
                    criteria: (r.rubric_criteria ?? []).sort((a: any, b: any) => a.position - b.position).map((c: any) => ({
                      label: c.label, description: c.description ?? "", max_points: Number(c.max_points),
                    })),
                  })} className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">Editar</button>
                  <button onClick={() => { if (confirm("¿Eliminar?")) del.mutate(r.id); }}
                    className="rounded-md p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {r.description && <p className="mt-1 text-sm text-muted-foreground">{r.description}</p>}
              <div className="mt-3 overflow-hidden rounded-md border border-border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <tr><th className="px-3 py-1.5">Criterio</th><th className="px-3 py-1.5">Descripción</th><th className="px-3 py-1.5">Puntos</th></tr>
                  </thead>
                  <tbody>
                    {(r.rubric_criteria ?? []).sort((a: any, b: any) => a.position - b.position).map((c: any) => (
                      <tr key={c.id} className="border-t border-border">
                        <td className="px-3 py-1.5 font-medium">{c.label}</td>
                        <td className="px-3 py-1.5 text-muted-foreground">{c.description ?? "—"}</td>
                        <td className="px-3 py-1.5">{c.max_points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (!form.name.trim()) return toast.error("Nombre requerido"); save.mutate(); }}
        className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="flex items-center gap-2 font-semibold"><Plus className="h-4 w-4" /> {form.id ? "Editar rúbrica" : "Nueva rúbrica"}</div>
        <Input label="Nombre" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
        <Input label="Descripción" value={form.description} onChange={(v) => setForm({ ...form, description: v })} textarea />
        <label className="block">
          <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Tarea vinculada (opcional)</span>
          <select value={form.assignment_id} onChange={(e) => setForm({ ...form, assignment_id: e.target.value })}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
            <option value="">— Ninguna —</option>
            {(assignments as any[]).map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
          </select>
        </label>
        <div className="space-y-2">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Criterios</div>
          {form.criteria.map((c: any, i: number) => (
            <div key={i} className="space-y-1 rounded-md border border-border p-2">
              <div className="flex items-center gap-2">
                <input value={c.label} onChange={(e) => {
                  const x = [...form.criteria]; x[i] = { ...x[i], label: e.target.value }; setForm({ ...form, criteria: x });
                }} placeholder="Criterio" className="flex-1 rounded-md border border-border bg-background px-2 py-1 text-sm" />
                <input type="number" value={c.max_points} min={0} onChange={(e) => {
                  const x = [...form.criteria]; x[i] = { ...x[i], max_points: Number(e.target.value) || 0 }; setForm({ ...form, criteria: x });
                }} className="w-16 rounded-md border border-border bg-background px-2 py-1 text-sm" />
                <button type="button" onClick={() => {
                  const x = form.criteria.filter((_: any, k: number) => k !== i); setForm({ ...form, criteria: x.length ? x : [{ label: "", description: "", max_points: 10 }] });
                }} className="rounded-md p-1 text-muted-foreground hover:text-destructive">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input value={c.description} onChange={(e) => {
                const x = [...form.criteria]; x[i] = { ...x[i], description: e.target.value }; setForm({ ...form, criteria: x });
              }} placeholder="Descripción (opcional)" className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs" />
            </div>
          ))}
          <button type="button" onClick={() => setForm({ ...form, criteria: [...form.criteria, { label: "", description: "", max_points: 10 }] })}
            className="w-full rounded-md border border-dashed border-border px-2 py-1.5 text-xs text-muted-foreground hover:bg-muted">
            + Añadir criterio
          </button>
        </div>
        <div className="flex gap-2">
          {form.id && (
            <button type="button" onClick={() => setForm(empty)}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
          )}
          <button disabled={save.isPending}
            className="flex-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
            {save.isPending ? "Guardando…" : form.id ? "Actualizar" : "Crear rúbrica"}
          </button>
        </div>
      </form>
    </div>
  );
}


// ===== Qualitative comments (boletín) =====
function QualitativeCommentsTab({ classId }: { classId: string }) {
  const fnPeriods = useServerFn(listPeriods);
  const fnList = useServerFn(listQualitativeComments);
  const fnSave = useServerFn(upsertQualitativeComment);
  const qc = useQueryClient();
  const { data: periods = [] } = useQuery({ queryKey: ["periods"], queryFn: () => fnPeriods() });
  const active = (periods as any[]).find((p: any) => p.is_active) ?? (periods as any[])[0];
  const [periodId, setPeriodId] = useState<string>("");
  const selected = periodId || active?.id;

  const { data: rows = [] } = useQuery({
    queryKey: ["qc", classId, selected],
    queryFn: () => fnList({ data: { class_id: classId, period_id: selected! } }),
    enabled: !!selected,
  });

  const [drafts, setDrafts] = useState<Record<string, { comment: string; strengths: string; areas_to_improve: string; conduct_rating: string }>>({});

  useEffect(() => {
    const next: Record<string, { comment: string; strengths: string; areas_to_improve: string; conduct_rating: string }> = {};
    (rows as any[]).forEach((r: any) => {
      next[r.student_id] = {
        comment: r.comment?.comment ?? "",
        strengths: r.comment?.strengths ?? "",
        areas_to_improve: r.comment?.areas_to_improve ?? "",
        conduct_rating: r.comment?.conduct_rating ?? "",
      };
    });
    setDrafts(next);
  }, [rows]);

  const save = useMutation({
    mutationFn: (v: { student_id: string }) => fnSave({ data: {
      class_id: classId, period_id: selected!, student_id: v.student_id,
      ...drafts[v.student_id],
    } }),
    onSuccess: () => { toast.success("Comentario guardado"); qc.invalidateQueries({ queryKey: ["qc", classId, selected] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm text-muted-foreground">Período</label>
        <select
          value={selected ?? ""}
          onChange={(e) => setPeriodId(e.target.value)}
          className="h-9 rounded-md border border-border bg-card px-2 text-sm"
        >
          {(periods as any[]).map((p: any) => (
            <option key={p.id} value={p.id}>{p.name}{p.is_active ? " (activo)" : ""}</option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          Estos comentarios se incluirán en el boletín del estudiante para el período seleccionado.
        </p>
      </div>

      {!selected ? (
        <div className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
          Configura un período académico para registrar comentarios cualitativos.
        </div>
      ) : (rows as any[]).length === 0 ? (
        <div className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">
          No hay estudiantes matriculados en esta clase.
        </div>
      ) : (
        <div className="space-y-3">
          {(rows as any[]).map((r: any) => {
            const d = drafts[r.student_id] ?? { comment: "", strengths: "", areas_to_improve: "", conduct_rating: "" };
            const update = (k: "comment" | "strengths" | "areas_to_improve" | "conduct_rating", v: string) =>
              setDrafts((prev) => ({ ...prev, [r.student_id]: { ...(prev[r.student_id] ?? d), [k]: v } }));
            return (
              <div key={r.student_id} className="rounded-lg border border-border bg-card p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="font-medium">{r.student_name ?? "Estudiante"}</div>
                  <div className="flex items-center gap-2">
                    <select
                      value={d.conduct_rating}
                      onChange={(e) => update("conduct_rating", e.target.value)}
                      className="h-8 rounded-md border border-border bg-background px-2 text-xs"
                    >
                      <option value="">Conducta…</option>
                      <option value="Excelente">Excelente</option>
                      <option value="Muy buena">Muy buena</option>
                      <option value="Buena">Buena</option>
                      <option value="Regular">Regular</option>
                      <option value="Debe mejorar">Debe mejorar</option>
                    </select>
                    <button
                      onClick={() => save.mutate({ student_id: r.student_id })}
                      disabled={save.isPending}
                      className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
                    >
                      Guardar
                    </button>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-muted-foreground">Fortalezas</label>
                    <textarea
                      value={d.strengths}
                      onChange={(e) => update("strengths", e.target.value)}
                      rows={3}
                      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                      placeholder="Aspectos destacados del estudiante"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-muted-foreground">Áreas por mejorar</label>
                    <textarea
                      value={d.areas_to_improve}
                      onChange={(e) => update("areas_to_improve", e.target.value)}
                      rows={3}
                      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                      placeholder="Recomendaciones de mejora"
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <label className="mb-1 block text-xs text-muted-foreground">Comentario general (boletín)</label>
                  <textarea
                    value={d.comment}
                    onChange={(e) => update("comment", e.target.value)}
                    rows={3}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                    placeholder="Comentario que aparecerá en el boletín del período"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
