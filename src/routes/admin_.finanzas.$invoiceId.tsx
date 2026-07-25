import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { getInvoice, recordPayment, cancelInvoice } from "@/lib/finance.functions";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Plus, Paperclip, Ban, FileText } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin_/finanzas/$invoiceId")({
  head: () => ({ meta: [{ title: "Factura — Class Center" }] }),
  component: InvoiceDetail,
});

const STATUS: Record<string, string> = {
  pending: "Pendiente", partial: "Parcial", paid: "Pagada", overdue: "Vencida", cancelled: "Cancelada",
};

function fmt(n: number | string, cur = "DOP") {
  return new Intl.NumberFormat("es-DO", { style: "currency", currency: cur }).format(Number(n));
}

function InvoiceDetail() {
  const { invoiceId } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const fnGet = useServerFn(getInvoice);
  const fnPay = useServerFn(recordPayment);
  const fnCancel = useServerFn(cancelInvoice);

  const { data: inv } = useQuery({
    queryKey: ["invoice", invoiceId],
    queryFn: () => fnGet({ data: { id: invoiceId } }),
    enabled: !!user,
  });

  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState<any>({ amount: 0, method: "cash", reference: "", paid_at: today, notes: "", file: null as File | null });
  const due = inv ? Number(inv.total) - Number(inv.paid_amount) : 0;

  const pay = useMutation({
    mutationFn: async () => {
      let receipt_path: string | null = null;
      if (form.file) {
        const path = `${invoiceId}/${Date.now()}_${form.file.name}`;
        const { error } = await supabase.storage.from("payment-receipts").upload(path, form.file);
        if (error) throw new Error(error.message);
        receipt_path = path;
      }
      return fnPay({ data: {
        invoice_id: invoiceId, amount: Number(form.amount), method: form.method,
        reference: form.reference || null, paid_at: form.paid_at,
        receipt_path, notes: form.notes || null,
      }});
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoice", invoiceId] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
      qc.invalidateQueries({ queryKey: ["fin-summary"] });
      setOpen(false); toast.success("Pago registrado");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const cancel = useMutation({
    mutationFn: () => fnCancel({ data: { id: invoiceId } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["invoice", invoiceId] }); toast.success("Factura cancelada"); },
    onError: (e: any) => toast.error(e.message),
  });

  async function openReceipt(path: string) {
    const { data, error } = await supabase.storage.from("payment-receipts").createSignedUrl(path, 120);
    if (error) return toast.error(error.message);
    window.open(data.signedUrl, "_blank");
  }

  if (!inv) return <AppShell title="Factura"><div className="text-muted-foreground">Cargando…</div></AppShell>;

  return (
    <AppShell title={`Factura ${inv.number}`} subtitle={`${inv.student_name} · vence ${inv.due_date}`}>
      <div className="mb-4 flex items-center justify-between">
        <Link to="/admin/finanzas" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Volver a Finanzas
        </Link>
        <button
          onClick={async () => {
            const { downloadInvoicePdf } = await import("@/lib/invoice-pdf");
            downloadInvoicePdf({
              tenant: inv.tenant ?? { name: "Colegio" },
              invoice: {
                number: inv.number, ncf: inv.ncf, ncf_type: inv.ncf_type,
                issue_date: inv.issue_date, due_date: inv.due_date,
                currency: inv.currency, subtotal: Number(inv.subtotal), total: Number(inv.total),
                paid_amount: Number(inv.paid_amount), status: inv.status, notes: inv.notes,
              },
              student_name: inv.student_name,
              items: inv.items,
            });
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
        >
          <FileText className="h-4 w-4" /> Descargar PDF
        </button>
      </div>

      {inv.ncf && (
        <div className="mb-4 rounded-md border border-primary/30 bg-primary/5 px-4 py-2 text-sm">
          <span className="text-muted-foreground">NCF: </span>
          <span className="font-mono font-semibold">{inv.ncf}</span>
          {inv.ncf_type && <span className="ml-2 text-xs text-muted-foreground">({inv.ncf_type})</span>}
        </div>
      )}


      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-lg border border-border bg-card p-5">
            <div className="mb-3 text-xs uppercase tracking-wider text-muted-foreground">Conceptos</div>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="py-2">Descripción</th><th className="py-2 text-right">Cant.</th><th className="py-2 text-right">Precio</th><th className="py-2 text-right">Total</th></tr>
              </thead>
              <tbody>
                {inv.items.map((it: any) => (
                  <tr key={it.id} className="border-t border-border">
                    <td className="py-2">{it.description}</td>
                    <td className="py-2 text-right">{it.quantity}</td>
                    <td className="py-2 text-right">{fmt(it.unit_amount, inv.currency)}</td>
                    <td className="py-2 text-right">{fmt(it.line_total, inv.currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border"><td colSpan={3} className="py-3 text-right text-sm text-muted-foreground">Total</td><td className="py-3 text-right font-display text-lg font-semibold">{fmt(inv.total, inv.currency)}</td></tr>
              </tfoot>
            </table>
          </div>

          <div className="rounded-lg border border-border bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Pagos registrados</div>
              {inv.status !== "cancelled" && due > 0 && (
                <button onClick={() => { setForm({ ...form, amount: due }); setOpen(true); }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90">
                  <Plus className="h-3.5 w-3.5" /> Registrar pago
                </button>
              )}
            </div>
            {inv.payments.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">Sin pagos todavía.</div>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr><th className="py-2">Fecha</th><th className="py-2">Método</th><th className="py-2">Referencia</th><th className="py-2 text-right">Monto</th><th className="py-2"></th></tr>
                </thead>
                <tbody>
                  {inv.payments.map((p: any) => (
                    <tr key={p.id} className="border-t border-border">
                      <td className="py-2">{p.paid_at}</td>
                      <td className="py-2 capitalize">{p.method}</td>
                      <td className="py-2 text-muted-foreground">{p.reference ?? "—"}</td>
                      <td className="py-2 text-right">{fmt(p.amount, p.currency)}</td>
                      <td className="py-2 text-right">
                        {p.receipt_path && (
                          <button onClick={() => openReceipt(p.receipt_path)} className="text-xs text-primary hover:underline">
                            <Paperclip className="inline h-3 w-3" /> Ver
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <aside className="space-y-3">
          <div className="rounded-lg border border-border bg-card p-5">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">Estado</div>
            <div className="mt-1 font-display text-2xl">{STATUS[inv.status]}</div>
            <div className="mt-4 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span>{fmt(inv.total, inv.currency)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Pagado</span><span>{fmt(inv.paid_amount, inv.currency)}</span></div>
              <div className="flex justify-between border-t border-border pt-1 font-medium"><span>Pendiente</span><span>{fmt(due, inv.currency)}</span></div>
            </div>
            {inv.notes && <div className="mt-4 rounded-md bg-muted/40 p-3 text-xs text-muted-foreground">{inv.notes}</div>}
          </div>

          {inv.status !== "cancelled" && inv.status !== "paid" && (
            <button onClick={() => confirm("¿Cancelar esta factura?") && cancel.mutate()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-rose-300 px-3 py-2 text-sm text-rose-700 hover:bg-rose-50">
              <Ban className="h-4 w-4" /> Cancelar factura
            </button>
          )}
        </aside>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-xl bg-card p-6 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-lg font-semibold">Registrar pago</h3>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <label className="col-span-1"><span className="text-muted-foreground">Monto</span>
                <input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" /></label>
              <label className="col-span-1"><span className="text-muted-foreground">Fecha</span>
                <input type="date" value={form.paid_at} onChange={(e) => setForm({ ...form, paid_at: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" /></label>
              <label className="col-span-1"><span className="text-muted-foreground">Método</span>
                <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2">
                  <option value="cash">Efectivo</option><option value="transfer">Transferencia</option>
                  <option value="card">Tarjeta</option><option value="check">Cheque</option><option value="other">Otro</option>
                </select></label>
              <label className="col-span-1"><span className="text-muted-foreground">Referencia</span>
                <input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" /></label>
              <label className="col-span-2"><span className="text-muted-foreground">Comprobante (opcional)</span>
                <input type="file" accept="image/*,application/pdf" onChange={(e) => setForm({ ...form, file: e.target.files?.[0] ?? null })} className="mt-1 w-full text-xs" /></label>
              <label className="col-span-2"><span className="text-muted-foreground">Notas</span>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2" /></label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setOpen(false)} className="rounded-md border border-border px-3 py-2 text-sm">Cancelar</button>
              <button disabled={pay.isPending || !form.amount} onClick={() => pay.mutate()}
                className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {pay.isPending ? "Guardando…" : "Registrar pago"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
