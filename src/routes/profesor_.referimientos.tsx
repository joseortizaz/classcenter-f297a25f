import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { toast } from "sonner";
import { ArrowLeft, HeartPulse, Plus, FileText } from "lucide-react";
import {
  createTeacherReferral,
  listMyTeacherReferrals,
  listMyClassesWithRoster,
} from "@/lib/teacher-referrals.functions";

export const Route = createFileRoute("/profesor_/referimientos")({
  head: () => ({ meta: [{ title: "Referimientos al psicólogo — Class Center" }] }),
  component: TeacherReferralsPage,
});

const REASON_OPTIONS = [
  { value: "comportamiento_agresivo", label: "Comportamiento agresivo" },
  { value: "desatencion", label: "Desatención" },
  { value: "dificultades_aprendizaje", label: "Dificultades en el aprendizaje" },
  { value: "otro", label: "Otro" },
];

const REASON_LABEL: Record<string, string> = Object.fromEntries(
  REASON_OPTIONS.map((r) => [r.value, r.label]),
);

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente",
  in_review: "En revisión",
  closed: "Cerrado",
};

function TeacherReferralsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const qc = useQueryClient();
  const listFn = useServerFn(listMyTeacherReferrals);
  const classesFn = useServerFn(listMyClassesWithRoster);
  const createFn = useServerFn(createTeacherReferral);

  const { data: referrals = [], isLoading } = useQuery({
    queryKey: ["my-teacher-referrals"], queryFn: () => listFn(), enabled: !!user,
  });
  const { data: classes = [] } = useQuery({
    queryKey: ["my-classes-with-roster"], queryFn: () => classesFn(), enabled: !!user,
  });

  const [showForm, setShowForm] = useState(false);
  const [classId, setClassId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [reason, setReason] = useState("comportamiento_agresivo");
  const [description, setDescription] = useState("");
  const [actions, setActions] = useState("");
  const [results, setResults] = useState("");

  const selectedClass = useMemo(
    () => (classes as any[]).find((c) => c.id === classId),
    [classes, classId],
  );

  const createMut = useMutation({
    mutationFn: (d: any) => createFn({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-teacher-referrals"] });
      toast.success("Referimiento enviado al psicólogo");
      setShowForm(false);
      setClassId(""); setStudentId(""); setReason("comportamiento_agresivo");
      setDescription(""); setActions(""); setResults("");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) return toast.error("Selecciona un estudiante");
    if (description.trim().length < 5) return toast.error("Describe el motivo (mín. 5 caracteres)");
    createMut.mutate({
      student_id: studentId,
      class_id: classId || undefined,
      grade_level: selectedClass?.grade_level ?? "",
      section: selectedClass?.section ?? "",
      reason,
      reason_description: description,
      actions_taken: actions,
      results_obtained: results,
    });
  };

  return (
    <AppShell
      title="Referimientos al psicólogo"
      subtitle="Refiere a estudiantes que requieran acompañamiento psicológico del centro."
    >
      <div className="mb-4 flex items-center justify-between">
        <Link to="/profesor" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Mis clases
        </Link>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" /> {showForm ? "Cancelar" : "Nuevo referimiento"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="mb-8 rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium">
            <HeartPulse className="h-4 w-4 text-[#3F7D6B]" /> Formulario de referimiento
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Clase">
              <select
                value={classId}
                onChange={(e) => { setClassId(e.target.value); setStudentId(""); }}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">— Selecciona —</option>
                {(classes as any[]).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.grade_level}{c.section ? ` ${c.section}` : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Estudiante">
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                disabled={!classId}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm disabled:opacity-50"
              >
                <option value="">— Selecciona —</option>
                {(selectedClass?.students ?? []).map((s: any) => (
                  <option key={s.id} value={s.id}>{s.full_name}</option>
                ))}
              </select>
            </Field>
            <Field label="Curso / grado">
              <input value={selectedClass?.grade_level ?? ""} readOnly
                className="w-full rounded-md border border-input bg-muted px-3 py-2 text-sm" />
            </Field>
            <Field label="Sección">
              <input value={selectedClass?.section ?? ""} readOnly
                className="w-full rounded-md border border-input bg-muted px-3 py-2 text-sm" />
            </Field>
          </div>

          <Field label="Motivo del referimiento">
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            >
              {REASON_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </Field>

          <Field label="Descripción del caso">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Describe la situación observada, frecuencia, contexto…"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Acciones implementadas">
              <textarea
                value={actions}
                onChange={(e) => setActions(e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder="¿Qué estrategias has aplicado en el aula?"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Resultados obtenidos">
              <textarea
                value={results}
                onChange={(e) => setResults(e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder="¿Qué resultados has observado tras esas acciones?"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </Field>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)}
              className="rounded-md px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
            <button type="submit" disabled={createMut.isPending}
              className="rounded-md bg-[#3F7D6B] px-4 py-2 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
              {createMut.isPending ? "Enviando…" : "Enviar referimiento"}
            </button>
          </div>
        </form>
      )}

      <h2 className="mb-3 font-display text-lg">Mis referimientos</h2>
      {isLoading ? (
        <div className="text-sm text-muted-foreground">Cargando…</div>
      ) : referrals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-muted/30 p-8 text-center text-muted-foreground">
          Aún no has enviado referimientos.
        </div>
      ) : (
        <div className="space-y-3">
          {(referrals as any[]).map((r) => (
            <article key={r.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-medium">{r.student_name}</div>
                  <div className="text-xs text-muted-foreground">
                    {r.grade_level || "—"}{r.section ? ` · Sección ${r.section}` : ""} · {new Date(r.created_at).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                    {REASON_LABEL[r.reason] ?? r.reason}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${
                    r.status === "pending" ? "bg-amber-100 text-amber-700"
                    : r.status === "in_review" ? "bg-blue-100 text-blue-700"
                    : "bg-muted text-muted-foreground"
                  }`}>{STATUS_LABEL[r.status]}</span>
                </div>
              </div>
              <p className="mt-2 text-sm">{r.reason_description}</p>
              {(r.actions_taken || r.results_obtained) && (
                <div className="mt-2 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                  {r.actions_taken && <div><strong className="text-foreground">Acciones:</strong> {r.actions_taken}</div>}
                  {r.results_obtained && <div><strong className="text-foreground">Resultados:</strong> {r.results_obtained}</div>}
                </div>
              )}
              {r.psychologist_notes && (
                <div className="mt-3 rounded-md border border-emerald-900/10 bg-emerald-50/40 p-2 text-xs">
                  <div className="font-medium text-[#3F7D6B] inline-flex items-center gap-1">
                    <FileText className="h-3 w-3" /> Respuesta del psicólogo
                  </div>
                  <p className="mt-1 text-foreground">{r.psychologist_notes}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
