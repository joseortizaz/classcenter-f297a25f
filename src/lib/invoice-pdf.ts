import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export type InvoicePdfData = {
  tenant: { name: string; fiscal_name?: string | null; rnc?: string | null; address?: string | null; contact_phone?: string | null; contact_email?: string | null };
  invoice: {
    number: string; ncf?: string | null; ncf_type?: string | null; issue_date: string; due_date: string;
    currency: string; subtotal: number; total: number; paid_amount: number; status: string; notes?: string | null;
  };
  student_name: string;
  items: Array<{ description: string; quantity: number; unit_amount: number; line_total: number }>;
};

function money(n: number, cur = "DOP") {
  return new Intl.NumberFormat("es-DO", { style: "currency", currency: cur }).format(Number(n));
}

export function downloadInvoicePdf(d: InvoicePdfData) {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const W = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, W, 70, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(d.tenant.fiscal_name || d.tenant.name, 40, 30);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  if (d.tenant.rnc) doc.text(`RNC: ${d.tenant.rnc}`, 40, 46);
  if (d.tenant.address) doc.text(d.tenant.address, 40, 60);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("FACTURA", W - 40, 100, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Número: ${d.invoice.number}`, W - 40, 118, { align: "right" });
  if (d.invoice.ncf) doc.text(`NCF: ${d.invoice.ncf}`, W - 40, 132, { align: "right" });
  doc.text(`Emitida: ${d.invoice.issue_date}`, W - 40, 146, { align: "right" });
  doc.text(`Vence: ${d.invoice.due_date}`, W - 40, 160, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.text("Facturar a:", 40, 100);
  doc.setFont("helvetica", "normal");
  doc.text(d.student_name, 40, 118);

  autoTable(doc, {
    startY: 180,
    head: [["Descripción", "Cant.", "Unitario", "Total"]],
    body: d.items.map((i) => [
      i.description,
      String(i.quantity),
      money(i.unit_amount, d.invoice.currency),
      money(i.line_total, d.invoice.currency),
    ]),
    styles: { fontSize: 10 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  const y = (doc as any).lastAutoTable.finalY + 20;
  doc.setFont("helvetica", "normal");
  doc.text(`Subtotal: ${money(d.invoice.subtotal, d.invoice.currency)}`, W - 40, y, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.text(`Total: ${money(d.invoice.total, d.invoice.currency)}`, W - 40, y + 16, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.text(`Pagado: ${money(d.invoice.paid_amount, d.invoice.currency)}`, W - 40, y + 32, { align: "right" });
  doc.text(`Estado: ${d.invoice.status}`, W - 40, y + 48, { align: "right" });

  if (d.invoice.notes) {
    doc.setFontSize(9);
    doc.text(`Notas: ${d.invoice.notes}`, 40, y + 32, { maxWidth: W - 200 });
  }

  doc.save(`${d.invoice.number}.pdf`);
}
