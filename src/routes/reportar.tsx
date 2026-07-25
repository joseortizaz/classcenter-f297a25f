import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { submitAnonymousReport } from "@/lib/wellbeing-reports.functions";
import { useTenant } from "@/lib/tenant-context";
import { ShieldCheck, ArrowLeft, Copy, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/reportar")({
  head: () => ({
    meta: [
      { title: "Reportar una situación (anónimo) — Class Center" },
      { name: "description", content: "Canal seguro y confidencial para reportar acoso, violencia u otras situaciones. Puedes reportar de forma completamente anónima." },
    ],
  }),
  component: ReportarPage,
});

function ReportarPage() {
  const { tenant } = useTenant();
  const submit = useServerFn(submitAnonymousReport);
  const [caseCode, setCaseCode] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: (d: any) => submit({ data: d }),
    onSuccess: (r) => setCaseCode(r.case_code),
    onError: (e: any) => toast.error(e.message ?? "No se pudo enviar el reporte"),
  });

  if (caseCode) return <SuccessScreen code={caseCode} />;

  return (
    <div className="min-h-screen bg-[#F4F7F6]">
      <header className="border-b border-emerald-900/10 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Volver
          </Link>
          <div className="flex items-center gap-2 text-sm text-[#3F7D6B]">
            <ShieldCheck className="h-4 w-4" /> Canal seguro
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="font-display text-3xl">Reportar una situación</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Este canal es <strong>anónimo</strong>. No se registra tu identidad, correo, IP ni dispositivo.
          Al enviar recibirás un <strong>código de caso</strong> para dar seguimiento y ver respuestas del equipo de bienestar.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            mut.mutate({
              tenant_slug: tenant?.slug ?? "demo",
              category: fd.get("category"),
              severity: fd.get("severity"),
              subject_type: fd.get("subject_type"),
              subject_student_name: fd.get("subject_student_name") || "",
              reporter_role: fd.get("reporter_role"),
              narrative: fd.get("narrative"),
              is_anonymous: true,
            });
          }}
          className="mt-8 space-y-5 rounded-lg border border-emerald-900/10 bg-white p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-muted-foreground">Categoría *</span>
              <select name="category" required className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="bullying">Bullying / Acoso escolar</option>
                <option value="acoso">Acoso o abuso</option>
                <option value="violencia">Violencia física</option>
                <option value="autolesion">Autolesión / ideación suicida</option>
                <option value="drogas">Consumo de sustancias</option>
                <option value="discriminacion">Discriminación</option>
                <option value="otro">Otro</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-muted-foreground">Nivel de urgencia *</span>
              <select name="severity" required className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" defaultValue="media">
                <option value="baja">Baja</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
                <option value="critica">Crítica (riesgo inmediato)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-muted-foreground">¿A quién afecta? *</span>
              <select name="subject_type" required className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="self">A mí</option>
                <option value="student">A otro estudiante</option>
                <option value="staff">A un miembro del personal</option>
                <option value="unknown">Prefiero no decir</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-muted-foreground">Yo soy *</span>
              <select name="reporter_role" required className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="student">Estudiante</option>
                <option value="parent">Padre/Madre/Tutor</option>
                <option value="teacher">Docente</option>
                <option value="otro">Otro</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Nombre del estudiante afectado (opcional)</span>
            <input name="subject_student_name" maxLength={200} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Describe lo que sucede *</span>
            <textarea name="narrative" required minLength={20} maxLength={6000} rows={7}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              placeholder="Cuenta con el mayor detalle posible: qué está pasando, dónde, cuándo, con qué frecuencia, quiénes están involucrados. Esta información se cifra antes de guardarse." />
          </label>

          <div className="rounded-md bg-amber-50 p-3 text-xs text-amber-900 border border-amber-200">
            <AlertTriangle className="inline h-3.5 w-3.5 mr-1" />
            Si hay riesgo inmediato para la vida, llama al <strong>911</strong> antes de reportar aquí.
          </div>

          <button disabled={mut.isPending}
            className="w-full rounded-md bg-[#3F7D6B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
            {mut.isPending ? "Enviando…" : "Enviar reporte anónimo"}
          </button>
        </form>
      </main>
    </div>
  );
}

function SuccessScreen({ code }: { code: string }) {
  return (
    <div className="min-h-screen bg-[#F4F7F6] flex items-center justify-center px-4">
      <div className="max-w-lg w-full rounded-lg border border-emerald-900/10 bg-white p-8 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h1 className="mt-3 font-display text-2xl">Reporte enviado</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Guarda este código en un lugar seguro. Es la <strong>única</strong> forma de darle seguimiento a tu caso.
          No lo compartas con nadie que no deba tener acceso.
        </p>
        <div className="mt-5 rounded-md border-2 border-dashed border-emerald-300 bg-emerald-50 p-4">
          <div className="font-mono text-lg font-semibold text-emerald-900 select-all break-all">{code}</div>
        </div>
        <button
          onClick={() => { navigator.clipboard.writeText(code); toast.success("Código copiado"); }}
          className="mt-4 inline-flex items-center gap-2 rounded-md border border-emerald-900/15 bg-white px-3 py-2 text-sm hover:bg-emerald-50"
        >
          <Copy className="h-4 w-4" /> Copiar código
        </button>
        <div className="mt-6">
          <Link to="/seguimiento" className="text-sm font-medium text-[#3F7D6B] hover:underline">
            Ir a seguimiento →
          </Link>
        </div>
      </div>
    </div>
  );
}
