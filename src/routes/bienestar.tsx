import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listStudents, upsertStudent } from "@/lib/wellbeing.functions";
import { useAuth } from "@/hooks/use-auth";
import { HeartPulse, Plus, ArrowLeft, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/bienestar")({
  head: () => ({ meta: [{ title: "Bienestar Psicológico — Class Center" }] }),
  component: BienestarList,
});

const riskMeta: Record<string, { label: string; cls: string }> = {
  green: { label: "Estable", cls: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  yellow: { label: "Seguimiento", cls: "bg-amber-100 text-amber-800 border-amber-200" },
  red: { label: "Prioridad", cls: "bg-rose-100 text-rose-700 border-rose-200" },
};

function BienestarList() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const list = useServerFn(listStudents);
  const create = useServerFn(upsertStudent);
  const [open, setOpen] = useState(false);

  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["wb-students"],
    queryFn: () => list(),
    enabled: !!user,
  });

  const mut = useMutation({
    mutationFn: (payload: any) => create({ data: payload }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["wb-students"] }); setOpen(false); toast.success("Ficha creada"); },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });

  return (
    <div className="min-h-screen bg-[#F4F7F6]">
      <header className="border-b border-emerald-900/10 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Panel
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#3F7D6B] text-white">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-semibold">Bienestar Psicológico</div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Confidencial</div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl">Fichas de estudiantes</h1>
            <p className="mt-1 text-sm text-muted-foreground inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" /> Bitácora cifrada AES-256 · acceso solo del psicólogo
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/bienestar/gestion"
              className="inline-flex items-center gap-2 rounded-md border border-emerald-900/15 bg-white px-3.5 py-2 text-sm font-medium text-[#3F7D6B] hover:bg-emerald-50"
            >
              Gestión psicológica
            </Link>
            <button
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-2 rounded-md bg-[#3F7D6B] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#346759]"
            >
              <Plus className="h-4 w-4" /> Nueva ficha
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="text-sm text-muted-foreground">Cargando…</div>
        ) : students.length === 0 ? (
          <div className="rounded-lg border border-dashed border-emerald-900/15 bg-white p-10 text-center text-sm text-muted-foreground">
            No hay fichas registradas todavía.
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-emerald-900/10 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-emerald-50/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Estudiante</th>
                  <th className="px-4 py-3 font-medium">Curso</th>
                  <th className="px-4 py-3 font-medium">Semáforo</th>
                  <th className="px-4 py-3 font-medium">Actualizado</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {students.map((s: any) => {
                  const r = riskMeta[s.current_risk] ?? riskMeta.green;
                  return (
                    <tr key={s.id} className="border-t border-emerald-900/5 hover:bg-emerald-50/30">
                      <td className="px-4 py-3 font-medium">{s.full_name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{[s.grade, s.section].filter(Boolean).join(" · ") || "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${r.cls}`}>
                          <span className="h-1.5 w-1.5 rounded-full bg-current" /> {r.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {s.risk_updated_at ? new Date(s.risk_updated_at).toLocaleDateString("es-DO") : "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to="/bienestar/$studentId"
                          params={{ studentId: s.id }}
                          className="text-sm font-medium text-[#3F7D6B] hover:underline"
                        >
                          Abrir →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {open && <NewStudentDialog onClose={() => setOpen(false)} onSubmit={(d) => mut.mutate(d)} loading={mut.isPending} />}
    </div>
  );
}

function NewStudentDialog({
  onClose, onSubmit, loading,
}: { onClose: () => void; onSubmit: (d: any) => void; loading: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          onSubmit(Object.fromEntries(f.entries()));
        }}
        className="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl"
      >
        <h2 className="font-display text-xl">Nueva ficha</h2>
        <p className="mt-1 text-xs text-muted-foreground">Datos básicos del estudiante. La bitácora se agrega después.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field name="full_name" label="Nombre completo" required className="col-span-2" />
          <Field name="grade" label="Curso" />
          <Field name="section" label="Sección" />
          <Field name="birthdate" label="Fecha de nacimiento" type="date" />
          <Field name="guardian_name" label="Tutor" />
          <Field name="guardian_phone" label="Tel. tutor" />
          <Field name="guardian_email" label="Email tutor" type="email" />
          <div className="col-span-2">
            <label className="block text-xs font-medium text-muted-foreground">Antecedentes</label>
            <textarea name="background" rows={3} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
          <button disabled={loading} className="rounded-md bg-[#3F7D6B] px-4 py-2 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
            {loading ? "Guardando…" : "Guardar ficha"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ name, label, type = "text", required, className }: any) {
  return (
    <div className={className}>
      <label className="block text-xs font-medium text-muted-foreground">{label}</label>
      <input
        name={name}
        type={type}
        required={required}
        className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
      />
    </div>
  );
}
