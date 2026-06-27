import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { getStudentOverview, getClassDetail, listAssignments } from "@/lib/academic.functions";
import { listSchedule, listRubrics, getMySubmission, submitAssignment, getSubmissionSignedUrl } from "@/lib/teacher-extras.functions";
import { MaterialsTab } from "./profesor_.clase.$classId";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { GraduationCap, CheckCircle2, BookOpen, CalendarDays, ListChecks, ClipboardList, Paperclip, Download, Link2 } from "lucide-react";

export const Route = createFileRoute("/estudiante_/clase/$classId")({
  head: () => ({ meta: [{ title: "Mi clase — Class Center" }] }),
  component: StudentClassDetail,
});

const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

type Tab = "aula" | "cronograma" | "tareas" | "rubricas";

function StudentClassDetail() {
  const { classId } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);
  const [tab, setTab] = useState<Tab>("aula");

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

      <div className="mb-6 flex gap-2 overflow-x-auto border-b border-border">
        {[
          { id: "aula" as const, label: "Aula virtual", icon: BookOpen },
          { id: "cronograma" as const, label: "Cronograma", icon: CalendarDays },
          { id: "tareas" as const, label: "Tareas", icon: ClipboardList },
          { id: "rubricas" as const, label: "Rúbricas", icon: ListChecks },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm ${
              tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}>
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "aula" && <MaterialsTab classId={classId} />}
      {tab === "cronograma" && <StudentSchedule classId={classId} />}
      {tab === "tareas" && <StudentAssignments classId={classId} />}
      {tab === "rubricas" && <StudentRubrics classId={classId} />}
    </AppShell>
  );
}

function StudentSchedule({ classId }: { classId: string }) {
  const fnList = useServerFn(listSchedule);
  const { data: rows = [] } = useQuery({
    queryKey: ["schedule", classId],
    queryFn: () => fnList({ data: { class_id: classId } }),
  });
  if (!rows.length) {
    return <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-muted-foreground">El profesor no ha publicado el cronograma aún.</div>;
  }
  const byDay = new Map<number, any[]>();
  (rows as any[]).forEach((r) => { if (!byDay.has(r.weekday)) byDay.set(r.weekday, []); byDay.get(r.weekday)!.push(r); });
  return (
    <div className="space-y-3">
      {WEEKDAYS.map((d, i) => (
        <div key={i} className="rounded-xl border border-border bg-card p-4">
          <div className="mb-2 font-semibold">{d}</div>
          {!byDay.get(i)?.length && <div className="text-xs text-muted-foreground">Sin sesiones.</div>}
          {byDay.get(i)?.sort((a, b) => a.start_time.localeCompare(b.start_time)).map((r) => (
            <div key={r.id} className="rounded-md border border-border bg-background px-3 py-2 text-sm">
              <span className="font-medium">{r.start_time.slice(0,5)} – {r.end_time.slice(0,5)}</span>
              {r.topic && <span className="ml-2 text-muted-foreground">· {r.topic}</span>}
              {r.room && <span className="ml-2 text-xs text-muted-foreground">Aula {r.room}</span>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function StudentRubrics({ classId }: { classId: string }) {
  const fnList = useServerFn(listRubrics);
  const { data: rows = [] } = useQuery({
    queryKey: ["rubrics", classId],
    queryFn: () => fnList({ data: { class_id: classId } }),
  });
  if (!rows.length) return <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-muted-foreground">No hay rúbricas publicadas.</div>;
  return (
    <div className="space-y-3">
      {(rows as any[]).map((r) => {
        const total = (r.rubric_criteria ?? []).reduce((s: number, c: any) => s + Number(c.max_points), 0);
        return (
          <div key={r.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="font-semibold">{r.name}</div>
              <span className="text-xs text-muted-foreground">Total: {total} pts</span>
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
  );
}

function StudentAssignments({ classId }: { classId: string }) {
  const fnList = useServerFn(listAssignments);
  const { data: rows = [] } = useQuery({
    queryKey: ["assignments", classId],
    queryFn: () => fnList({ data: { class_id: classId } }),
  });
  if (!rows.length) return <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-muted-foreground">Aún no hay tareas asignadas.</div>;
  return (
    <div className="space-y-3">
      {(rows as any[]).map((a) => <StudentAssignmentRow key={a.id} assignment={a} classId={classId} />)}
    </div>
  );
}

function StudentAssignmentRow({ assignment, classId }: { assignment: any; classId: string }) {
  const qc = useQueryClient();
  const fnMy = useServerFn(getMySubmission);
  const fnSubmit = useServerFn(submitAssignment);
  const fnSigned = useServerFn(getSubmissionSignedUrl);
  const { data: sub } = useQuery({
    queryKey: ["my-sub", assignment.id],
    queryFn: () => fnMy({ data: { assignment_id: assignment.id } }),
  });
  const [open, setOpen] = useState(false);
  const [content, setContent] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [att, setAtt] = useState<{ path: string; name: string; mime: string; size: number } | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (sub) {
      setContent(sub.content ?? "");
      setExternalUrl(sub.external_url ?? "");
      if (sub.attachment_path) setAtt({ path: sub.attachment_path, name: sub.attachment_name ?? "archivo", mime: sub.attachment_mime ?? "", size: sub.attachment_size ?? 0 });
    }
  }, [sub]);

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "bin";
      const path = `submissions/${classId}/${assignment.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("class-materials").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      setAtt({ path, name: file.name, mime: file.type, size: file.size });
      toast.success("Archivo subido");
    } catch (e: any) { toast.error(e.message); } finally { setUploading(false); }
  }

  const mut = useMutation({
    mutationFn: () => fnSubmit({ data: {
      assignment_id: assignment.id,
      content, external_url: externalUrl,
      attachment_path: att?.path ?? "",
      attachment_name: att?.name ?? "",
      attachment_mime: att?.mime ?? "",
      attachment_size: att?.size ?? 0,
    }}),
    onSuccess: () => { toast.success("Entrega enviada"); setOpen(false); qc.invalidateQueries({ queryKey: ["my-sub", assignment.id] }); },
    onError: (e: any) => toast.error(e.message),
  });

  async function openAttachment(path: string) {
    try { const { url } = await fnSigned({ data: { path } }); window.open(url, "_blank", "noopener,noreferrer"); }
    catch (e: any) { toast.error(e.message); }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-semibold">{assignment.title}</div>
          <div className="text-xs text-muted-foreground">
            {assignment.due_date ? `Entrega: ${assignment.due_date}` : "Sin fecha"} · {assignment.max_score} pts
          </div>
        </div>
        {sub ? (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">
            Entregado{sub.is_late ? " (tarde)" : ""}
          </span>
        ) : (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Pendiente</span>
        )}
      </div>
      {assignment.description && <p className="mt-1 text-sm text-muted-foreground">{assignment.description}</p>}
      <button onClick={() => setOpen((v) => !v)}
        className="mt-3 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted">
        {open ? "Cerrar" : sub ? "Editar entrega" : "Enviar entrega"}
      </button>
      {open && (
        <form onSubmit={(e) => { e.preventDefault(); mut.mutate(); }} className="mt-3 space-y-3 rounded-md border border-border bg-background p-3">
          <label className="block">
            <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Comentario / respuesta</span>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={4}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Enlace externo (opcional)</span>
            <input value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <div>
            <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Archivo (opcional)</span>
            <input type="file" disabled={uploading} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
              className="block w-full text-sm" />
            {att && (
              <div className="mt-2 inline-flex items-center gap-2 rounded-md bg-muted px-2 py-1 text-xs">
                <Paperclip className="h-3.5 w-3.5" /> {att.name}
              </div>
            )}
          </div>
          <button disabled={mut.isPending || uploading}
            className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60">
            {mut.isPending ? "Enviando…" : sub ? "Actualizar entrega" : "Enviar entrega"}
          </button>
        </form>
      )}
      {sub && !open && (
        <div className="mt-3 space-y-2 rounded-md border border-border bg-background p-3 text-sm">
          {sub.content && <p className="whitespace-pre-wrap text-muted-foreground">{sub.content}</p>}
          <div className="flex flex-wrap gap-2">
            {sub.external_url && (
              <a href={sub.external_url} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">
                <Link2 className="h-3 w-3" /> Enlace
              </a>
            )}
            {sub.attachment_path && (
              <button onClick={() => openAttachment(sub.attachment_path!)}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">
                <Download className="h-3 w-3" /> {sub.attachment_name ?? "Archivo"}
              </button>
            )}
          </div>
          <div className="text-xs text-muted-foreground">Enviado {new Date(sub.submitted_at).toLocaleString("es-DO")}</div>
        </div>
      )}
    </div>
  );
}
