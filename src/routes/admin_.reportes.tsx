import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import {
  getAttendanceReport, getDelinquencyReport, getPerformanceReport,
  exportDataset, bulkImportStudents,
} from "@/lib/admin-reports.functions";
import {
  ArrowLeft, BarChart3, FileSpreadsheet, Upload, Download,
  AlertTriangle, TrendingDown, CheckCircle2, XCircle, Info,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin_/reportes")({
  head: () => ({ meta: [{ title: "Reportes — Administración" }] }),
  component: ReportsPanel,
});

type Tab = "reportes" | "exportar" | "importar";

function ReportsPanel() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("reportes");

  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);
  if (loading || !user) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Cargando…</div>;

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Administración
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-semibold">Reportes y datos</div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Class Center</div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex gap-1 border-b border-border">
          {([
            ["reportes", "Reportes", BarChart3],
            ["exportar", "Exportar", FileSpreadsheet],
            ["importar", "Importación masiva", Upload],
          ] as [Tab, string, any][]).map(([k, label, Icon]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {tab === "reportes" && <ReportsTab />}
          {tab === "exportar" && <ExportsTab />}
          {tab === "importar" && <ImportTab />}
        </div>
      </main>
    </div>
  );
}

// ============ REPORTS ============
function ReportsTab() {
  const fnAtt = useServerFn(getAttendanceReport);
  const fnDel = useServerFn(getDelinquencyReport);
  const fnPerf = useServerFn(getPerformanceReport);
  const att = useQuery({ queryKey: ["rpt-att"], queryFn: () => fnAtt(), retry: false });
  const del = useQuery({ queryKey: ["rpt-del"], queryFn: () => fnDel(), retry: false });
  const perf = useQuery({ queryKey: ["rpt-perf"], queryFn: () => fnPerf(), retry: false });

  const err = att.error || del.error || perf.error;
  if (err) return <div className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{(err as any).message}</div>;

  return (
    <div className="space-y-6">
      {/* Delinquency */}
      <Card icon={AlertTriangle} title="Morosidad" subtitle="Facturas vencidas no pagadas">
        {del.isLoading ? <Loading /> : del.data && (
          <>
            <div className="mb-3 grid grid-cols-3 gap-3">
              <Stat label="Familias con deuda" value={del.data.totals.students_overdue} />
              <Stat label="Facturas vencidas" value={del.data.totals.invoices_overdue} />
              <Stat label="Saldo total" value={`DOP ${del.data.totals.total_balance.toLocaleString("es-DO")}`} />
            </div>
            <SimpleTable
              empty="Sin morosidad. Excelente."
              headers={["Estudiante", "Teléfono", "Vencidas", "Saldo", "Días"]}
              rows={del.data.rows.slice(0, 20).map((r: any) => [
                r.student_name, r.phone ?? "—", r.overdue_count, `DOP ${r.balance.toLocaleString("es-DO")}`, r.days_overdue,
              ])}
            />
          </>
        )}
      </Card>

      {/* Attendance */}
      <Card icon={TrendingDown} title="Asistencia (últimos 60 días)" subtitle="Estudiantes con menor asistencia primero">
        {att.isLoading ? <Loading /> : att.data && (
          <SimpleTable
            empty="Sin datos de asistencia en el período."
            headers={["Estudiante", "Total", "Presente", "Tarde", "Ausente", "Justif.", "% asist."]}
            rows={att.data.students.slice(0, 20).map((s: any) => [
              s.student_name, s.total, s.present, s.late, s.absent, s.excused,
              <span className={s.attendance_rate < 85 ? "font-semibold text-rose-600" : "text-foreground"}>{s.attendance_rate}%</span>,
            ])}
          />
        )}
      </Card>

      {/* Performance */}
      <Card icon={BarChart3} title="Rendimiento académico" subtitle="Promedio por clase y estudiantes con menor promedio">
        {perf.isLoading ? <Loading /> : perf.data && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <h4 className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Promedio por clase</h4>
              <SimpleTable
                empty="Sin calificaciones aún."
                headers={["Clase", "Asignatura", "Promedio", "Notas"]}
                rows={perf.data.classes.slice(0, 12).map((c: any) => [c.class_name, c.subject, `${c.avg_pct}%`, c.graded_items])}
              />
            </div>
            <div>
              <h4 className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Estudiantes con menor promedio</h4>
              <SimpleTable
                empty="Sin calificaciones aún."
                headers={["Estudiante", "Promedio", "Notas"]}
                rows={perf.data.students.slice(0, 12).map((s: any) => [
                  s.student_name,
                  <span className={s.avg_pct < 70 ? "font-semibold text-rose-600" : ""}>{s.avg_pct}%</span>,
                  s.graded_items,
                ])}
              />
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

// ============ EXPORTS ============
function ExportsTab() {
  const fn = useServerFn(exportDataset);
  const exp = useMutation({
    mutationFn: (kind: "grades" | "invoices" | "attendance") => fn({ data: { kind } }),
    onSuccess: (r: any) => {
      const blob = new Blob(["\uFEFF" + r.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = r.filename;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      toast.success("Descarga lista");
    },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });

  const items = [
    { kind: "grades", title: "Notas (calificaciones)", desc: "Por estudiante, tarea y porcentaje." },
    { kind: "invoices", title: "Facturas", desc: "Estado de cuenta y morosidad." },
    { kind: "attendance", title: "Asistencia", desc: "Registros del último período (máx. 20k)." },
  ] as const;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {items.map((it) => (
        <article key={it.kind} className="rounded-lg border border-border bg-card p-5">
          <h3 className="font-display text-lg">{it.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{it.desc}</p>
          <button
            disabled={exp.isPending && exp.variables === it.kind}
            onClick={() => exp.mutate(it.kind)}
            className="mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            <Download className="h-4 w-4" />
            {exp.isPending && exp.variables === it.kind ? "Generando…" : "Descargar CSV"}
          </button>
          <p className="mt-3 text-[11px] text-muted-foreground">Compatible con Excel · UTF-8 BOM incluido.</p>
        </article>
      ))}
    </div>
  );
}

// ============ IMPORT ============
function ImportTab() {
  const fn = useServerFn(bulkImportStudents);
  const [rows, setRows] = useState<any[]>([]);
  const [filename, setFilename] = useState<string>("");
  const [results, setResults] = useState<any | null>(null);

  const imp = useMutation({
    mutationFn: (rows: any[]) => fn({ data: { rows } }),
    onSuccess: (r: any) => { setResults(r); toast.success(`${r.created} creados · ${r.existing} existentes · ${r.errors} errores`); },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });

  function onFile(file: File) {
    setFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || "");
        const parsed = parseCsv(text);
        setRows(parsed);
        setResults(null);
        toast.success(`${parsed.length} filas detectadas`);
      } catch (e: any) {
        toast.error("CSV inválido: " + e.message);
      }
    };
    reader.readAsText(file, "utf-8");
  }

  return (
    <div className="space-y-5">
      <article className="rounded-lg border border-border bg-card p-5">
        <h3 className="font-display text-lg">Importar estudiantes y matrículas</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Sube un CSV. Columnas: <code className="rounded bg-muted px-1 text-xs">email,full_name,password,phone,class_name,parent_email</code> (las últimas 4 opcionales).
          Si <code className="rounded bg-muted px-1 text-xs">class_name</code> coincide con una clase del colegio, el estudiante queda matriculado.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/50 px-3.5 py-2 text-sm font-medium cursor-pointer hover:bg-muted">
            <Upload className="h-4 w-4" /> Elegir CSV
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
          <button
            onClick={downloadTemplate}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm hover:bg-muted">
            <Download className="h-4 w-4" /> Plantilla
          </button>
          {filename && <span className="text-sm text-muted-foreground">{filename} · {rows.length} filas</span>}
        </div>

        {rows.length > 0 && (
          <div className="mt-4">
            <div className="mb-2 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              Si no se incluye contraseña, se genera una temporal. El email debe ser único; si ya existe se reutiliza.
            </div>
            <button
              disabled={imp.isPending}
              onClick={() => imp.mutate(rows)}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
              {imp.isPending ? "Importando…" : `Importar ${rows.length} estudiantes`}
            </button>
          </div>
        )}
      </article>

      {results && (
        <article className="rounded-lg border border-border bg-card p-5">
          <h3 className="font-display text-lg">Resultado</h3>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <Stat label="Creados" value={results.created} />
            <Stat label="Ya existían" value={results.existing} />
            <Stat label="Errores" value={results.errors} />
          </div>
          <div className="mt-4 max-h-80 overflow-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/70 text-xs uppercase text-muted-foreground">
                <tr><th className="px-3 py-2 text-left">Email</th><th className="px-3 py-2 text-left">Estado</th><th className="px-3 py-2 text-left">Matrícula</th><th className="px-3 py-2 text-left">Detalle</th></tr>
              </thead>
              <tbody>
                {(results.results as any[]).map((r, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-3 py-2">{r.email}</td>
                    <td className="px-3 py-2">
                      {r.status === "error" ? <span className="inline-flex items-center gap-1 text-rose-600"><XCircle className="h-3.5 w-3.5" /> error</span>
                        : <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> {r.status}</span>}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{r.enrolled ? "✓" : "—"}{r.linked_parent ? " · padre ✓" : ""}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{r.message ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </div>
  );
}

function downloadTemplate() {
  const csv = "email,full_name,password,phone,class_name,parent_email\nmaria.perez@example.com,María Pérez,,809-555-0101,3ro A,padre.perez@example.com\n";
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "plantilla-estudiantes.csv";
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

function parseCsv(text: string): any[] {
  // Minimal RFC-ish CSV parser handling quotes
  const out: any[] = [];
  const lines = text.replace(/\r\n/g, "\n").replace(/^\uFEFF/, "").split("\n").filter(l => l.trim().length > 0);
  if (!lines.length) return out;
  const parseLine = (line: string): string[] => {
    const cells: string[] = []; let cur = ""; let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else {
        if (ch === '"') q = true;
        else if (ch === ",") { cells.push(cur); cur = ""; }
        else cur += ch;
      }
    }
    cells.push(cur);
    return cells.map(c => c.trim());
  };
  const headers = parseLine(lines[0]).map(h => h.toLowerCase());
  for (let i = 1; i < lines.length; i++) {
    const cells = parseLine(lines[i]);
    const row: any = {};
    headers.forEach((h, idx) => { if (cells[idx] !== undefined && cells[idx] !== "") row[h] = cells[idx]; });
    if (row.email && row.full_name) out.push(row);
  }
  return out;
}

// ============ Shared UI ============
function Card({ icon: Icon, title, subtitle, children }: any) {
  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <header className="mb-4 flex items-start gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary"><Icon className="h-5 w-5" /></div>
        <div>
          <h2 className="font-display text-lg">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}
function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-md border border-border bg-muted/30 p-3">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-display text-xl">{value}</div>
    </div>
  );
}
function SimpleTable({ headers, rows, empty }: { headers: string[]; rows: any[][]; empty: string }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
          <tr>{headers.map((h) => <th key={h} className="px-3 py-2 text-left font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-border">
              {r.map((c, j) => <td key={j} className="px-3 py-2">{c as any}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Loading() { return <div className="text-sm text-muted-foreground">Cargando…</div>; }
