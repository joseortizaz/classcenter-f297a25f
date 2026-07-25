import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import {
  listFeeConcepts, upsertFeeConcept, deleteFeeConcept,
  listStudents, listInvoices, createInvoice, getFinanceSummary,
} from "@/lib/finance.functions";
import {
  getTenantFiscalConfig, updateTenantFiscalConfig,
  listNcfSequences, upsertNcfSequence, deactivateNcfSequence,
} from "@/lib/ncf.functions";
import { Plus, Trash2, Receipt, Wallet, TrendingDown, CalendarClock, FileText, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin_/finanzas")({
  head: () => ({ meta: [{ title: "Finanzas — Class Center" }] }),
  component: AdminFinance,
});

type Tab = "resumen" | "facturas" | "conceptos" | "fiscal";

function AdminFinance() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("resumen");
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  return (
    <AppShell title="Finanzas" subtitle="Conceptos, facturación y cobros del colegio">
      <div className="flex gap-1 border-b border-border overflow-x-auto">
        {([
          ["resumen", "Resumen"],
          ["facturas", "Facturas"],
          ["conceptos", "Conceptos de cobro"],
          ["fiscal", "Configuración fiscal (NCF)"],
        ] as [Tab, string][]).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`whitespace-nowrap px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {l}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {tab === "resumen" && <SummaryPanel />}
        {tab === "facturas" && <InvoicesPanel />}
        {tab === "conceptos" && <ConceptsPanel />}
        {tab === "fiscal" && <FiscalPanel />}
      </div>
    </AppShell>
  );
}


function fmt(n: number | string, cur = "DOP") {
  const v = Number(n);
  return new Intl.NumberFormat("es-DO", { style: "currency", currency: cur, maximumFractionDigits: 2 }).format(v);
}

// ============== Resumen ==============
function SummaryPanel() {
  const fn = useServerFn(getFinanceSummary);
  const { data, isLoading } = useQuery({ queryKey: ["fin-summary"], queryFn: () => fn() });
  if (isLoading) return <div className="text-sm text-muted-foreground">Cargando…</div>;
  if (!data) return null;
  const items = [
    { icon: Receipt, label: "Facturado total", value: fmt(data.totalBilled), color: "bg-primary/10 text-primary" },
    { icon: Wallet, label: "Cobrado total", value: fmt(data.totalPaid), color: "bg-emerald-100 text-emerald-700" },
    { icon: TrendingDown, label: "Pendiente de cobro", value: fmt(data.pending), color: "bg-amber-100 text-amber-700" },
    { icon: CalendarClock, label: "Facturado este mes", value: fmt(data.billedThisMonth), color: "bg-sky-100 text-sky-700" },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((it) => (
        <div key={it.label} className="rounded-lg border border-border bg-card p-4">
          <div className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${it.color}`}>
            <it.icon className="h-4 w-4" />
          </div>
          <div className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">{it.label}</div>
          <div className="mt-1 font-display text-2xl">{it.value}</div>
        </div>
      ))}
    </div>
  );
}

// ============== Conceptos ==============
function ConceptsPanel() {
  const qc = useQueryClient();
  const fnList = useServerFn(listFeeConcepts);
  const fnUpsert = useServerFn(upsertFeeConcept);
  const fnDelete = useServerFn(deleteFeeConcept);
  const { data: items = [] } = useQuery({ queryKey: ["fee-concepts"], queryFn: () => fnList() });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<any>({ code: "", name: "", amount: 0, currency: "DOP", periodicity: "monthly", is_active: true });

  const save = useMutation({
    mutationFn: (d: any) => fnUpsert({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["fee-concepts"] }); setOpen(false); toast.success("Concepto guardado"); },
    onError: (e: any) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: (id: string) => fnDelete({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["fee-concepts"] }),
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <>
      <div className="mb-3 flex justify-end">
        <button onClick={() => { setForm({ code: "", name: "", amount: 0, currency: "DOP", periodicity: "monthly", is_active: true }); setOpen(true); }}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" /> Nuevo concepto
        </button>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr><th className="px-4 py-3">Código</th><th className="px-4 py-3">Nombre</th><th className="px-4 py-3">Monto</th><th className="px-4 py-3">Periodicidad</th><th className="px-4 py-3"></th></tr>
          </thead>
          <tbody>
            {items.map((c: any) => (
              <tr key={c.id} className="border-t border-border">
                <td className="px-4 py-3 font-mono text-xs">{c.code}</td>
                <td className="px-4 py-3 font-medium">{c.name}</td>
                <td className="px-4 py-3">{fmt(c.amount, c.currency)}</td>
                <td className="px-4 py-3 text-muted-foreground">{c.periodicity}</td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => { setForm(c); setOpen(true); }} className="text-xs text-primary hover:underline">Editar</button>
                  <button onClick={() => confirm("¿Eliminar?") && del.mutate(c.id)} className="ml-3 text-xs text-rose-600 hover:underline"><Trash2 className="inline h-3 w-3" /></button>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Sin conceptos todavía.</td></tr>}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-lg rounded-xl bg-card p-6 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-lg font-semibold">Concepto de cobro</h3>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <label className="col-span-1"><span className="text-muted-foreground">Código</span>
                <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" /></label>
              <label className="col-span-1"><span className="text-muted-foreground">Moneda</span>
                <input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} maxLength={3} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" /></label>
              <label className="col-span-2"><span className="text-muted-foreground">Nombre</span>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" /></label>
              <label className="col-span-1"><span className="text-muted-foreground">Monto</span>
                <input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" /></label>
              <label className="col-span-1"><span className="text-muted-foreground">Periodicidad</span>
                <select value={form.periodicity} onChange={(e) => setForm({ ...form, periodicity: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2">
                  <option value="one_time">Único</option><option value="monthly">Mensual</option><option value="annual">Anual</option>
                </select></label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setOpen(false)} className="rounded-md border border-border px-3 py-2 text-sm">Cancelar</button>
              <button onClick={() => save.mutate({
                id: form.id, code: form.code, name: form.name,
                amount: Number(form.amount), currency: form.currency || "DOP",
                periodicity: form.periodicity, is_active: form.is_active ?? true,
              })} className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:bg-primary/90">Guardar</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ============== Facturas ==============
const STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente", partial: "Parcial", paid: "Pagada", overdue: "Vencida", cancelled: "Cancelada",
};
const STATUS_COLOR: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800", partial: "bg-sky-100 text-sky-800",
  paid: "bg-emerald-100 text-emerald-800", overdue: "bg-rose-100 text-rose-800",
  cancelled: "bg-slate-200 text-slate-700",
};

function InvoicesPanel() {
  const qc = useQueryClient();
  const fnList = useServerFn(listInvoices);
  const fnStudents = useServerFn(listStudents);
  const fnConcepts = useServerFn(listFeeConcepts);
  const fnCreate = useServerFn(createInvoice);
  const [open, setOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("");

  const { data: invs = [], isLoading } = useQuery({
    queryKey: ["invoices", statusFilter],
    queryFn: () => fnList({ data: statusFilter ? { status: statusFilter } : {} }),
  });
  const { data: students = [] } = useQuery({ queryKey: ["fin-students"], queryFn: () => fnStudents() });
  const { data: concepts = [] } = useQuery({ queryKey: ["fee-concepts"], queryFn: () => fnConcepts() });

  const today = new Date().toISOString().slice(0, 10);
  const inOneMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const [form, setForm] = useState<any>({
    student_id: "", issue_date: today, due_date: inOneMonth, currency: "DOP",
    items: [{ fee_concept_id: "", description: "", quantity: 1, unit_amount: 0 }],
  });

  const create = useMutation({
    mutationFn: (d: any) => fnCreate({ data: d }),
    onSuccess: (r: any) => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["fin-summary"] });
      setOpen(false);
      toast.success(`Factura ${r.number} creada`);
    },
    onError: (e: any) => toast.error(e.message),
  });

  const total = useMemo(() => form.items.reduce((s: number, i: any) => s + Number(i.quantity || 0) * Number(i.unit_amount || 0), 0), [form.items]);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-border bg-background px-3 py-1.5 text-sm">
          <option value="">Todos los estados</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" /> Nueva factura
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Número</th><th className="px-4 py-3">NCF</th><th className="px-4 py-3">Estudiante</th>
              <th className="px-4 py-3">Emisión</th><th className="px-4 py-3">Vence</th>
              <th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Pagado</th>
              <th className="px-4 py-3">Estado</th><th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={9} className="px-4 py-6 text-center text-muted-foreground">Cargando…</td></tr>}
            {invs.map((i: any) => (
              <tr key={i.id} className="border-t border-border">
                <td className="px-4 py-3 font-mono text-xs">{i.number}</td>
                <td className="px-4 py-3 font-mono text-xs">{i.ncf ?? "—"}</td>
                <td className="px-4 py-3 font-medium">{i.student_name}</td>
                <td className="px-4 py-3 text-muted-foreground">{i.issue_date}</td>
                <td className="px-4 py-3 text-muted-foreground">{i.due_date}</td>
                <td className="px-4 py-3 text-right">{fmt(i.total, i.currency)}</td>
                <td className="px-4 py-3 text-right">{fmt(i.paid_amount, i.currency)}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLOR[i.status]}`}>{STATUS_LABEL[i.status]}</span></td>

                <td className="px-4 py-3 text-right">
                  <Link to="/admin/finanzas/$invoiceId" params={{ invoiceId: i.id }} className="text-xs text-primary hover:underline">
                    <FileText className="inline h-3.5 w-3.5" /> Ver
                  </Link>
                </td>
              </tr>
            ))}
            {!isLoading && invs.length === 0 && <tr><td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">No hay facturas.</td></tr>}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-card p-6 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-lg font-semibold">Nueva factura</h3>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <label className="col-span-2"><span className="text-muted-foreground">Estudiante</span>
                <select value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2">
                  <option value="">Seleccionar…</option>
                  {students.map((s: any) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                </select></label>
              <label><span className="text-muted-foreground">Fecha emisión</span>
                <input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" /></label>
              <label><span className="text-muted-foreground">Vencimiento</span>
                <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" /></label>
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-sm font-medium">Conceptos</div>
                <button onClick={() => setForm({ ...form, items: [...form.items, { fee_concept_id: "", description: "", quantity: 1, unit_amount: 0 }] })}
                  className="text-xs text-primary hover:underline"><Plus className="inline h-3 w-3" /> Agregar línea</button>
              </div>
              <div className="space-y-2">
                {form.items.map((it: any, idx: number) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 rounded-md border border-border bg-muted/20 p-2">
                    <select value={it.fee_concept_id} onChange={(e) => {
                      const c = concepts.find((x: any) => x.id === e.target.value);
                      const items = [...form.items];
                      items[idx] = { ...it, fee_concept_id: e.target.value, description: c?.name ?? it.description, unit_amount: c?.amount ?? it.unit_amount };
                      setForm({ ...form, items });
                    }} className="col-span-4 rounded-md border border-border bg-background px-2 py-1.5 text-xs">
                      <option value="">— libre —</option>
                      {concepts.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <input placeholder="Descripción" value={it.description} onChange={(e) => {
                      const items = [...form.items]; items[idx] = { ...it, description: e.target.value }; setForm({ ...form, items });
                    }} className="col-span-4 rounded-md border border-border bg-background px-2 py-1.5 text-xs" />
                    <input type="number" step="0.01" value={it.quantity} onChange={(e) => {
                      const items = [...form.items]; items[idx] = { ...it, quantity: Number(e.target.value) }; setForm({ ...form, items });
                    }} className="col-span-1 rounded-md border border-border bg-background px-2 py-1.5 text-xs text-right" />
                    <input type="number" step="0.01" value={it.unit_amount} onChange={(e) => {
                      const items = [...form.items]; items[idx] = { ...it, unit_amount: Number(e.target.value) }; setForm({ ...form, items });
                    }} className="col-span-2 rounded-md border border-border bg-background px-2 py-1.5 text-xs text-right" />
                    <button onClick={() => setForm({ ...form, items: form.items.filter((_: any, i: number) => i !== idx) })}
                      className="col-span-1 text-rose-600 hover:text-rose-700"><Trash2 className="mx-auto h-4 w-4" /></button>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-end text-sm">
                <div className="text-muted-foreground">Total:&nbsp;</div>
                <div className="font-display text-lg font-semibold">{fmt(total, form.currency)}</div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setOpen(false)} className="rounded-md border border-border px-3 py-2 text-sm">Cancelar</button>
              <button disabled={!form.student_id || form.items.length === 0 || create.isPending}
                onClick={() => create.mutate({
                  student_id: form.student_id, issue_date: form.issue_date, due_date: form.due_date,
                  currency: form.currency, items: form.items.map((i: any) => ({
                    fee_concept_id: i.fee_concept_id || null, description: i.description,
                    quantity: Number(i.quantity), unit_amount: Number(i.unit_amount),
                  })),
                })}
                className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {create.isPending ? "Guardando…" : "Crear factura"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ============== Fiscal (NCF) ==============
function FiscalPanel() {
  const qc = useQueryClient();
  const fnCfg = useServerFn(getTenantFiscalConfig);
  const fnSaveCfg = useServerFn(updateTenantFiscalConfig);
  const fnList = useServerFn(listNcfSequences);
  const fnUpsert = useServerFn(upsertNcfSequence);
  const fnDeact = useServerFn(deactivateNcfSequence);

  const { data: cfg } = useQuery({ queryKey: ["fiscal-cfg"], queryFn: () => fnCfg() });
  const { data: seqs = [] } = useQuery({ queryKey: ["ncf-seqs"], queryFn: () => fnList() });

  const [form, setForm] = useState({ ncf_enabled: false, rnc: "", fiscal_name: "" });
  useEffect(() => {
    if (cfg) setForm({ ncf_enabled: !!cfg.ncf_enabled, rnc: cfg.rnc ?? "", fiscal_name: cfg.fiscal_name ?? "" });
  }, [cfg]);

  const saveCfg = useMutation({
    mutationFn: () => fnSaveCfg({ data: form }),
    onSuccess: () => { toast.success("Configuración fiscal guardada"); qc.invalidateQueries({ queryKey: ["fiscal-cfg"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const [seqOpen, setSeqOpen] = useState(false);
  const [seqForm, setSeqForm] = useState<any>({
    ncf_type: "B02", prefix: "B02", range_from: 1, range_to: 1000,
    next_sequence: 1, expires_on: "", is_active: true, alert_threshold: 50,
  });
  const saveSeq = useMutation({
    mutationFn: () => fnUpsert({ data: seqForm }),
    onSuccess: () => { toast.success("Secuencia guardada"); setSeqOpen(false); qc.invalidateQueries({ queryKey: ["ncf-seqs"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const deact = useMutation({
    mutationFn: (id: string) => fnDeact({ data: { id } }),
    onSuccess: () => { toast.success("Secuencia desactivada"); qc.invalidateQueries({ queryKey: ["ncf-seqs"] }); },
  });

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="font-display text-lg">Datos fiscales del colegio</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="text-sm">RNC
            <input value={form.rnc} onChange={(e) => setForm({ ...form, rnc: e.target.value })}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm sm:col-span-2">Razón social (si difiere)
            <input value={form.fiscal_name} onChange={(e) => setForm({ ...form, fiscal_name: e.target.value })}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" />
          </label>
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.ncf_enabled} onChange={(e) => setForm({ ...form, ncf_enabled: e.target.checked })} />
          Habilitar emisión de NCF en facturas
        </label>
        <div className="mt-3 flex justify-end">
          <button onClick={() => saveCfg.mutate()} disabled={saveCfg.isPending}
            className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90">
            Guardar
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg">Secuencias NCF autorizadas</h3>
          <button onClick={() => setSeqOpen(true)} className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
            <Plus className="h-4 w-4" /> Nueva secuencia
          </button>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr><th className="px-2 py-2">Tipo</th><th className="px-2 py-2">Prefijo</th>
                <th className="px-2 py-2">Rango</th><th className="px-2 py-2">Próxima</th>
                <th className="px-2 py-2">Restantes</th><th className="px-2 py-2">Vence</th>
                <th className="px-2 py-2">Estado</th><th className="px-2 py-2"></th></tr>
            </thead>
            <tbody>
              {(seqs as any[]).length === 0 && (
                <tr><td colSpan={8} className="px-2 py-6 text-center text-muted-foreground">Sin secuencias configuradas.</td></tr>
              )}
              {(seqs as any[]).map((s) => (
                <tr key={s.id} className="border-t border-border">
                  <td className="px-2 py-2 font-mono">{s.ncf_type}</td>
                  <td className="px-2 py-2 font-mono">{s.prefix}</td>
                  <td className="px-2 py-2">{s.range_from} – {s.range_to}</td>
                  <td className="px-2 py-2 font-mono">{s.next_sequence}</td>
                  <td className={`px-2 py-2 ${s.low_stock ? "text-amber-600 font-medium" : ""}`}>
                    {s.remaining}{s.low_stock && <AlertTriangle className="ml-1 inline h-3 w-3" />}
                  </td>
                  <td className="px-2 py-2">{s.expires_on ?? "—"}{s.expired && <span className="ml-1 text-red-600">(vencida)</span>}</td>
                  <td className="px-2 py-2">{s.is_active ? "Activa" : "Inactiva"}</td>
                  <td className="px-2 py-2 text-right">
                    {s.is_active && (
                      <button onClick={() => deact.mutate(s.id)} className="text-xs text-muted-foreground hover:text-destructive">
                        Desactivar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {seqOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4" onClick={() => setSeqOpen(false)}>
          <div className="w-full max-w-lg rounded-lg border border-border bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-lg">Nueva secuencia NCF</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Tipo NCF
                <select value={seqForm.ncf_type}
                  onChange={(e) => setSeqForm({ ...seqForm, ncf_type: e.target.value, prefix: e.target.value })}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2">
                  {["B01","B02","B03","B04","B11","B14","B15","E31","E32","E34","E45"].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">Prefijo
                <input value={seqForm.prefix} onChange={(e) => setSeqForm({ ...seqForm, prefix: e.target.value })}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" />
              </label>
              <label className="text-sm">Desde
                <input type="number" min={1} value={seqForm.range_from}
                  onChange={(e) => setSeqForm({ ...seqForm, range_from: Number(e.target.value) })}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" />
              </label>
              <label className="text-sm">Hasta
                <input type="number" min={1} value={seqForm.range_to}
                  onChange={(e) => setSeqForm({ ...seqForm, range_to: Number(e.target.value) })}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" />
              </label>
              <label className="text-sm">Próxima a emitir
                <input type="number" min={1} value={seqForm.next_sequence}
                  onChange={(e) => setSeqForm({ ...seqForm, next_sequence: Number(e.target.value) })}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" />
              </label>
              <label className="text-sm">Vence
                <input type="date" value={seqForm.expires_on ?? ""}
                  onChange={(e) => setSeqForm({ ...seqForm, expires_on: e.target.value })}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" />
              </label>
              <label className="text-sm">Umbral de alerta (restantes)
                <input type="number" min={1} value={seqForm.alert_threshold}
                  onChange={(e) => setSeqForm({ ...seqForm, alert_threshold: Number(e.target.value) })}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setSeqOpen(false)} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">Cancelar</button>
              <button onClick={() => saveSeq.mutate()} disabled={saveSeq.isPending}
                className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90">Guardar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
