import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getReportCardTemplate, saveReportCardTemplate } from "@/lib/admin-extras.functions";
import { ArrowLeft, FileText, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin_/boletin")({
  head: () => ({ meta: [{ title: "Plantilla de boletín — Class Center" }] }),
  component: BoletinPage,
});

type Signature = { label: string; name?: string };
type Band = { label: string; min: number; max: number };

function BoletinPage() {
  const qc = useQueryClient();
  const fnGet = useServerFn(getReportCardTemplate);
  const fnSave = useServerFn(saveReportCardTemplate);
  const { data, isLoading } = useQuery({ queryKey: ["report-card-template"], queryFn: () => fnGet() });

  const [form, setForm] = useState({
    header_title: "",
    header_subtitle: "",
    logo_url: "",
    scale_min: 0,
    scale_max: 100,
    passing_score: 70,
    show_attendance: true,
    show_conduct: true,
    show_observations: true,
    footer_text: "",
  });
  const [signatures, setSignatures] = useState<Signature[]>([]);
  const [bands, setBands] = useState<Band[]>([]);

  useEffect(() => {
    if (data) {
      setForm({
        header_title: data.header_title ?? "",
        header_subtitle: data.header_subtitle ?? "",
        logo_url: data.logo_url ?? "",
        scale_min: Number(data.scale_min ?? 0),
        scale_max: Number(data.scale_max ?? 100),
        passing_score: Number(data.passing_score ?? 70),
        show_attendance: !!data.show_attendance,
        show_conduct: !!data.show_conduct,
        show_observations: !!data.show_observations,
        footer_text: data.footer_text ?? "",
      });
      setSignatures(Array.isArray(data.signatures) ? (data.signatures as unknown as Signature[]) : []);
      setBands(Array.isArray(data.grade_bands) ? (data.grade_bands as unknown as Band[]) : []);
    }
  }, [data]);

  const mSave = useMutation({
    mutationFn: (d: any) => fnSave({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["report-card-template"] }); toast.success("Plantilla guardada"); },
    onError: (e: any) => toast.error(e.message),
  });

  function setField<K extends keyof typeof form>(k: K, v: any) { setForm((f) => ({ ...f, [k]: v })); }

  function save() {
    mSave.mutate({ ...form, signatures, grade_bands: bands });
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Administración
          </Link>
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            <div className="font-display text-base font-semibold">Plantilla de boletín</div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 grid gap-6 lg:grid-cols-2">
        {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : (
          <>
            <section className="space-y-5">
              <Block title="Encabezado">
                <Input label="Título" value={form.header_title} onChange={(v) => setField("header_title", v)} placeholder="Boletín de calificaciones" />
                <Input label="Subtítulo" value={form.header_subtitle} onChange={(v) => setField("header_subtitle", v)} placeholder="Año escolar 2025-2026" />
                <Input label="URL del logo" value={form.logo_url} onChange={(v) => setField("logo_url", v)} placeholder="https://…" />
              </Block>

              <Block title="Escala de calificación">
                <div className="grid grid-cols-3 gap-3">
                  <Input label="Mínimo" type="number" value={String(form.scale_min)} onChange={(v) => setField("scale_min", Number(v))} />
                  <Input label="Máximo" type="number" value={String(form.scale_max)} onChange={(v) => setField("scale_max", Number(v))} />
                  <Input label="Aprobación" type="number" value={String(form.passing_score)} onChange={(v) => setField("passing_score", Number(v))} />
                </div>
                <div className="mt-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="text-xs font-medium text-muted-foreground">Bandas (rangos cualitativos)</div>
                    <button onClick={() => setBands((b) => [...b, { label: "", min: 0, max: 0 }])} className="text-xs inline-flex items-center gap-1 text-primary hover:underline"><Plus className="h-3 w-3" /> Agregar</button>
                  </div>
                  <div className="space-y-2">
                    {bands.map((b, i) => (
                      <div key={i} className="grid grid-cols-12 gap-2">
                        <input className="col-span-5 rounded-md border border-input bg-background px-2 py-1.5 text-sm" placeholder="Ej. Excelente" value={b.label} onChange={(e) => setBands((arr) => arr.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} />
                        <input type="number" className="col-span-3 rounded-md border border-input bg-background px-2 py-1.5 text-sm" placeholder="Min" value={b.min} onChange={(e) => setBands((arr) => arr.map((x, j) => j === i ? { ...x, min: Number(e.target.value) } : x))} />
                        <input type="number" className="col-span-3 rounded-md border border-input bg-background px-2 py-1.5 text-sm" placeholder="Max" value={b.max} onChange={(e) => setBands((arr) => arr.map((x, j) => j === i ? { ...x, max: Number(e.target.value) } : x))} />
                        <button onClick={() => setBands((arr) => arr.filter((_, j) => j !== i))} className="col-span-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    ))}
                    {bands.length === 0 && <div className="text-xs text-muted-foreground">Sin bandas.</div>}
                  </div>
                </div>
              </Block>

              <Block title="Secciones visibles">
                <Toggle label="Mostrar asistencia" checked={form.show_attendance} onChange={(v) => setField("show_attendance", v)} />
                <Toggle label="Mostrar conducta" checked={form.show_conduct} onChange={(v) => setField("show_conduct", v)} />
                <Toggle label="Mostrar observaciones del docente" checked={form.show_observations} onChange={(v) => setField("show_observations", v)} />
              </Block>

              <Block title="Firmas y pie">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="text-xs font-medium text-muted-foreground">Firmas</div>
                  <button onClick={() => setSignatures((s) => [...s, { label: "", name: "" }])} className="text-xs inline-flex items-center gap-1 text-primary hover:underline"><Plus className="h-3 w-3" /> Agregar</button>
                </div>
                <div className="space-y-2 mb-3">
                  {signatures.map((s, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2">
                      <input className="col-span-5 rounded-md border border-input bg-background px-2 py-1.5 text-sm" placeholder="Cargo (Director, Tutor…)" value={s.label} onChange={(e) => setSignatures((arr) => arr.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} />
                      <input className="col-span-6 rounded-md border border-input bg-background px-2 py-1.5 text-sm" placeholder="Nombre (opcional)" value={s.name ?? ""} onChange={(e) => setSignatures((arr) => arr.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                      <button onClick={() => setSignatures((arr) => arr.filter((_, j) => j !== i))} className="col-span-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                  {signatures.length === 0 && <div className="text-xs text-muted-foreground">Sin firmas.</div>}
                </div>
                <Input label="Texto del pie" value={form.footer_text} onChange={(v) => setField("footer_text", v)} placeholder="Documento generado por Class Center…" />
              </Block>

              <button onClick={save} disabled={mSave.isPending}
                className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
                <Save className="h-4 w-4" /> {mSave.isPending ? "Guardando…" : "Guardar plantilla"}
              </button>
            </section>

            {/* Vista previa */}
            <section>
              <div className="sticky top-6 rounded-lg border border-border bg-card p-6 shadow-sm">
                <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Vista previa</div>
                <div className="rounded-md border border-border p-5 bg-white text-slate-800">
                  <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
                    {form.logo_url ? <img src={form.logo_url} alt="Logo" className="h-12 w-12 object-contain" /> : <div className="h-12 w-12 rounded bg-slate-100" />}
                    <div>
                      <div className="font-display text-lg">{form.header_title || "Boletín de calificaciones"}</div>
                      <div className="text-xs text-slate-500">{form.header_subtitle || "—"}</div>
                    </div>
                  </div>
                  <div className="mt-4 text-sm">
                    <div className="font-medium">Estudiante: <span className="font-normal">Juan Pérez (ejemplo)</span></div>
                    <div className="font-medium">Curso: <span className="font-normal">5to A — ejemplo</span></div>
                  </div>
                  <table className="mt-4 w-full text-xs border border-slate-200">
                    <thead className="bg-slate-50">
                      <tr><th className="px-2 py-1 text-left">Materia</th><th className="px-2 py-1">Nota</th>{form.show_attendance && <th className="px-2 py-1">Asistencia</th>}{form.show_conduct && <th className="px-2 py-1">Conducta</th>}</tr>
                    </thead>
                    <tbody>
                      {[["Matemática", 87], ["Lengua", 92], ["Ciencias", 65]].map(([m, n]) => (
                        <tr key={m as string} className="border-t border-slate-200">
                          <td className="px-2 py-1">{m}</td>
                          <td className={`px-2 py-1 text-center ${Number(n) >= form.passing_score ? "text-emerald-700" : "text-rose-700"}`}>{n}</td>
                          {form.show_attendance && <td className="px-2 py-1 text-center">98%</td>}
                          {form.show_conduct && <td className="px-2 py-1 text-center">A</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {bands.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                      {bands.map((b, i) => <span key={i} className="rounded border border-slate-200 px-2 py-0.5">{b.label}: {b.min}-{b.max}</span>)}
                    </div>
                  )}
                  {form.show_observations && <div className="mt-4 text-xs text-slate-500 italic">Observaciones del docente: …</div>}
                  {signatures.length > 0 && (
                    <div className="mt-6 grid grid-cols-2 gap-6">
                      {signatures.map((s, i) => (
                        <div key={i} className="text-center text-xs">
                          <div className="border-t border-slate-400 pt-1">{s.name || "_________________"}</div>
                          <div className="text-slate-500">{s.label}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {form.footer_text && <div className="mt-6 border-t border-slate-200 pt-2 text-[10px] text-slate-500 text-center">{form.footer_text}</div>}
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function Block({ title, children }: any) {
  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <h3 className="font-display text-base mb-3">{title}</h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}
function Input({ label, value, onChange, type = "text", placeholder }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground mb-1">{label}</label>
      <input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
    </div>
  );
}
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between text-sm">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
