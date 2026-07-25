import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getReportByCaseCode, postReporterMessage } from "@/lib/wellbeing-reports.functions";
import { ArrowLeft, ShieldCheck, Send } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/seguimiento")({
  head: () => ({
    meta: [
      { title: "Seguimiento de reporte — Class Center" },
      { name: "description", content: "Consulta el estado y responde a tu reporte anónimo con el código de caso." },
    ],
  }),
  component: SeguimientoPage,
});

const statusLabels: Record<string, { l: string; c: string }> = {
  nuevo: { l: "Recibido", c: "bg-blue-100 text-blue-800" },
  en_revision: { l: "En revisión", c: "bg-amber-100 text-amber-800" },
  en_intervencion: { l: "En intervención", c: "bg-violet-100 text-violet-800" },
  derivado: { l: "Derivado a especialista", c: "bg-indigo-100 text-indigo-800" },
  cerrado: { l: "Cerrado", c: "bg-emerald-100 text-emerald-800" },
};

function SeguimientoPage() {
  const [code, setCode] = useState("");
  const [report, setReport] = useState<any | null>(null);
  const lookup = useServerFn(getReportByCaseCode);
  const reply = useServerFn(postReporterMessage);
  const [reply$, setReply] = useState("");

  const mLookup = useMutation({
    mutationFn: (c: string) => lookup({ data: { case_code: c } }),
    onSuccess: (d) => setReport(d),
    onError: (e: any) => toast.error(e.message ?? "No se encontró"),
  });
  const mReply = useMutation({
    mutationFn: (msg: string) => reply({ data: { case_code: code, message: msg } }),
    onSuccess: () => { setReply(""); toast.success("Mensaje enviado"); mLookup.mutate(code); },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });

  return (
    <div className="min-h-screen bg-[#F4F7F6]">
      <header className="border-b border-emerald-900/10 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Volver
          </Link>
          <div className="flex items-center gap-2 text-sm text-[#3F7D6B]">
            <ShieldCheck className="h-4 w-4" /> Anónimo
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="font-display text-3xl">Seguimiento de tu reporte</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ingresa el código de caso que recibiste al enviar tu reporte.
        </p>

        {!report && (
          <form
            onSubmit={(e) => { e.preventDefault(); mLookup.mutate(code.trim()); }}
            className="mt-6 flex gap-2"
          >
            <input value={code} onChange={(e) => setCode(e.target.value)}
              placeholder="CC-XXXX-XXXX-XXXX-XXXX" required
              className="flex-1 rounded-md border border-input bg-white px-3 py-2 text-sm font-mono uppercase" />
            <button disabled={mLookup.isPending}
              className="rounded-md bg-[#3F7D6B] px-4 py-2 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
              {mLookup.isPending ? "Buscando…" : "Consultar"}
            </button>
          </form>
        )}

        {report && (
          <div className="mt-6 space-y-5">
            <div className="rounded-lg border border-emerald-900/10 bg-white p-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-muted-foreground">Categoría</div>
                  <div className="font-medium">{report.category}</div>
                </div>
                <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusLabels[report.status]?.c ?? "bg-muted"}`}>
                  {statusLabels[report.status]?.l ?? report.status}
                </span>
              </div>
              <div className="mt-4 text-xs text-muted-foreground">Tu descripción original</div>
              <p className="mt-1 whitespace-pre-wrap text-sm">{report.narrative}</p>
              <div className="mt-3 text-[11px] text-muted-foreground">
                Actualizado: {new Date(report.updated_at).toLocaleString("es-DO")}
              </div>
            </div>

            <div className="rounded-lg border border-emerald-900/10 bg-white p-5">
              <h2 className="font-display text-lg">Conversación con el equipo de bienestar</h2>
              <div className="mt-3 space-y-3 max-h-96 overflow-y-auto">
                {report.messages.length === 0 && (
                  <p className="text-sm text-muted-foreground">Aún no hay mensajes. Puedes agregar información adicional abajo.</p>
                )}
                {report.messages.map((m: any) => (
                  <div key={m.id} className={`rounded-md p-3 text-sm ${m.direction === "from_staff" ? "bg-emerald-50 border border-emerald-100" : "bg-muted"}`}>
                    <div className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">
                      {m.direction === "from_staff" ? "Equipo de bienestar" : "Tú"} · {new Date(m.created_at).toLocaleString("es-DO")}
                    </div>
                    <div className="whitespace-pre-wrap">{m.text}</div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => { e.preventDefault(); if (reply$.trim()) mReply.mutate(reply$.trim()); }}
                className="mt-4 flex flex-col gap-2"
              >
                <textarea value={reply$} onChange={(e) => setReply(e.target.value)} rows={3}
                  maxLength={3000} placeholder="Agrega información o responde al equipo…"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                <button disabled={mReply.isPending || !reply$.trim()}
                  className="self-end inline-flex items-center gap-2 rounded-md bg-[#3F7D6B] px-4 py-2 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
                  <Send className="h-4 w-4" /> Enviar
                </button>
              </form>
            </div>

            <button onClick={() => { setReport(null); setCode(""); }} className="text-xs text-muted-foreground hover:text-foreground">
              ← Consultar otro código
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
