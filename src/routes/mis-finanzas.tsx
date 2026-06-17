import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { getMyFamilyInvoices, getInvoice } from "@/lib/finance.functions";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { Receipt, Wallet, Clock, Paperclip } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/mis-finanzas")({
  head: () => ({ meta: [{ title: "Mis pagos — Class Center" }] }),
  component: FamilyFinance,
});

const STATUS: Record<string, string> = {
  pending: "Pendiente", partial: "Parcial", paid: "Pagada", overdue: "Vencida", cancelled: "Cancelada",
};
const STATUS_COLOR: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800", partial: "bg-sky-100 text-sky-800",
  paid: "bg-emerald-100 text-emerald-800", overdue: "bg-rose-100 text-rose-800",
  cancelled: "bg-slate-200 text-slate-700",
};

function fmt(n: number | string, cur = "DOP") {
  return new Intl.NumberFormat("es-DO", { style: "currency", currency: cur }).format(Number(n));
}

function FamilyFinance() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);
  const fn = useServerFn(getMyFamilyInvoices);
  const { data: invs = [], isLoading } = useQuery({
    queryKey: ["my-family-invoices"], queryFn: () => fn(), enabled: !!user,
  });
  const [selected, setSelected] = useState<string | null>(null);

  const totals = invs.reduce(
    (a: any, i: any) => {
      if (i.status === "cancelled") return a;
      a.billed += Number(i.total);
      a.paid += Number(i.paid_amount);
      a.due += Number(i.total) - Number(i.paid_amount);
      return a;
    },
    { billed: 0, paid: 0, due: 0 },
  );

  return (
    <AppShell title="Mis pagos" subtitle="Estado de cuenta familiar">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card icon={Receipt} label="Facturado" value={fmt(totals.billed)} color="bg-primary/10 text-primary" />
        <Card icon={Wallet} label="Pagado" value={fmt(totals.paid)} color="bg-emerald-100 text-emerald-700" />
        <Card icon={Clock} label="Pendiente" value={fmt(totals.due)} color="bg-amber-100 text-amber-700" />
      </div>

      <div className="mt-6 overflow-hidden rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Número</th><th className="px-4 py-3">Estudiante</th>
              <th className="px-4 py-3">Vence</th>
              <th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Pagado</th>
              <th className="px-4 py-3">Estado</th><th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">Cargando…</td></tr>}
            {invs.map((i: any) => (
              <tr key={i.id} className="border-t border-border">
                <td className="px-4 py-3 font-mono text-xs">{i.number}</td>
                <td className="px-4 py-3 font-medium">{i.student_name}</td>
                <td className="px-4 py-3 text-muted-foreground">{i.due_date}</td>
                <td className="px-4 py-3 text-right">{fmt(i.total, i.currency)}</td>
                <td className="px-4 py-3 text-right">{fmt(i.paid_amount, i.currency)}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLOR[i.status]}`}>{STATUS[i.status]}</span></td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => setSelected(i.id)} className="text-xs text-primary hover:underline">Ver detalle</button>
                </td>
              </tr>
            ))}
            {!isLoading && invs.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">No tienes facturas registradas.</td></tr>}
          </tbody>
        </table>
      </div>

      {selected && <InvoiceModal id={selected} onClose={() => setSelected(null)} />}
    </AppShell>
  );
}

function Card({ icon: Icon, label, value, color }: any) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className={`inline-flex h-8 w-8 items-center justify-center rounded-md ${color}`}><Icon className="h-4 w-4" /></div>
      <div className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-2xl">{value}</div>
    </div>
  );
}

function InvoiceModal({ id, onClose }: { id: string; onClose: () => void }) {
  const fn = useServerFn(getInvoice);
  const { data: inv } = useQuery({ queryKey: ["family-invoice", id], queryFn: () => fn({ data: { id } }) });

  async function openReceipt(path: string) {
    const { data, error } = await supabase.storage.from("payment-receipts").createSignedUrl(path, 120);
    if (error) return toast.error(error.message);
    window.open(data.signedUrl, "_blank");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-card p-6 shadow-lg" onClick={(e) => e.stopPropagation()}>
        {!inv ? <div className="text-muted-foreground">Cargando…</div> : (
          <>
            <div className="flex items-start justify-between">
              <div>
                <div className="font-display text-xl font-semibold">Factura {inv.number}</div>
                <div className="text-sm text-muted-foreground">{inv.student_name} · emisión {inv.issue_date} · vence {inv.due_date}</div>
              </div>
              <span className={`rounded-full px-2 py-1 text-xs ${STATUS_COLOR[inv.status]}`}>{STATUS[inv.status]}</span>
            </div>

            <table className="mt-5 w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="py-2">Descripción</th><th className="py-2 text-right">Cant.</th><th className="py-2 text-right">Total</th></tr>
              </thead>
              <tbody>
                {inv.items.map((it: any) => (
                  <tr key={it.id} className="border-t border-border">
                    <td className="py-2">{it.description}</td>
                    <td className="py-2 text-right">{it.quantity}</td>
                    <td className="py-2 text-right">{fmt(it.line_total, inv.currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border"><td colSpan={2} className="py-2 text-right text-muted-foreground">Total</td><td className="py-2 text-right font-semibold">{fmt(inv.total, inv.currency)}</td></tr>
                <tr><td colSpan={2} className="py-1 text-right text-muted-foreground">Pagado</td><td className="py-1 text-right">{fmt(inv.paid_amount, inv.currency)}</td></tr>
                <tr><td colSpan={2} className="py-1 text-right text-muted-foreground">Pendiente</td><td className="py-1 text-right font-semibold">{fmt(Number(inv.total) - Number(inv.paid_amount), inv.currency)}</td></tr>
              </tfoot>
            </table>

            {inv.payments.length > 0 && (
              <div className="mt-6">
                <div className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Pagos</div>
                <ul className="space-y-1 text-sm">
                  {inv.payments.map((p: any) => (
                    <li key={p.id} className="flex items-center justify-between rounded-md bg-muted/30 px-3 py-2">
                      <span>{p.paid_at} · <span className="capitalize">{p.method}</span> {p.reference && <span className="text-muted-foreground">({p.reference})</span>}</span>
                      <span className="flex items-center gap-3">
                        <span>{fmt(p.amount, p.currency)}</span>
                        {p.receipt_path && (
                          <button onClick={() => openReceipt(p.receipt_path)} className="text-xs text-primary hover:underline">
                            <Paperclip className="inline h-3 w-3" /> Comprobante
                          </button>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 rounded-md border border-dashed border-border bg-muted/20 p-3 text-xs text-muted-foreground">
              Para pagar comunícate con administración del colegio. El pago en línea estará disponible próximamente.
            </div>
          </>
        )}
      </div>
    </div>
  );
}
