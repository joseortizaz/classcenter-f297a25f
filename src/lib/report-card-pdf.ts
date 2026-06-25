import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export type ReportCardData = {
  tenant: { name: string };
  student: { id?: string; name: string };
  period: { name: string; start_date: string; end_date: string };
  subjects: Array<{ subject: string; className: string; average: number | null; count: number }>;
  overall: number | null;
  attendance: { presents: number; absents: number; late: number; total: number; percentage: number | null };
  comments?: Array<{ subject: string; comment: string; strengths: string; areas_to_improve: string; conduct_rating: string }>;
  issuedAt: string;
};

function literalScale(avg: number | null): string {
  if (avg === null) return "—";
  if (avg >= 90) return "A · Excelente";
  if (avg >= 80) return "B · Muy bueno";
  if (avg >= 70) return "C · Bueno";
  if (avg >= 60) return "D · Aceptable";
  return "F · Reprobado";
}

export function downloadReportCardPdf(d: ReportCardData) {
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const W = doc.internal.pageSize.getWidth();

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, W, 70, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(d.tenant.name, 40, 32);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Boletín de Calificaciones", 40, 52);
  doc.text(
    `Emitido: ${new Date(d.issuedAt).toLocaleDateString()}`,
    W - 40, 52, { align: "right" },
  );

  // Student info
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  let y = 100;
  doc.setFont("helvetica", "bold");
  doc.text("Estudiante:", 40, y);
  doc.setFont("helvetica", "normal");
  doc.text(d.student.name, 130, y);

  y += 18;
  doc.setFont("helvetica", "bold");
  doc.text("Período:", 40, y);
  doc.setFont("helvetica", "normal");
  doc.text(`${d.period.name}  (${d.period.start_date} → ${d.period.end_date})`, 130, y);

  // Grades table
  autoTable(doc, {
    startY: y + 24,
    head: [["Asignatura", "Clase", "Evaluaciones", "Promedio", "Escala"]],
    body: d.subjects.map((s) => [
      s.subject,
      s.className,
      String(s.count),
      s.average !== null ? `${s.average}` : "—",
      literalScale(s.average),
    ]),
    styles: { fontSize: 10, cellPadding: 6 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    margin: { left: 40, right: 40 },
  });

  const afterTableY = (doc as any).lastAutoTable.finalY + 20;

  // Overall + attendance boxes
  const boxW = (W - 80 - 16) / 2;
  doc.setDrawColor(220);
  doc.setFillColor(245, 247, 250);
  doc.roundedRect(40, afterTableY, boxW, 70, 6, 6, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("PROMEDIO GENERAL", 52, afterTableY + 20);
  doc.setFontSize(24);
  doc.text(d.overall !== null ? `${d.overall}` : "—", 52, afterTableY + 50);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(literalScale(d.overall), 120, afterTableY + 50);

  doc.setFillColor(245, 247, 250);
  doc.roundedRect(40 + boxW + 16, afterTableY, boxW, 70, 6, 6, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("ASISTENCIA", 40 + boxW + 28, afterTableY + 20);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const a = d.attendance;
  doc.text(`Presentes: ${a.presents}   Ausentes: ${a.absents}   Tardanzas: ${a.late}`, 40 + boxW + 28, afterTableY + 38);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(a.percentage !== null ? `${a.percentage}%` : "Sin registros", 40 + boxW + 28, afterTableY + 60);

  // Observations / qualitative comments
  const comments = (d.comments ?? []).filter((c) => c.comment || c.strengths || c.areas_to_improve || c.conduct_rating);
  let obsY = afterTableY + 100;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Observaciones del docente", 40, obsY);
  obsY += 8;
  doc.setDrawColor(220);
  doc.line(40, obsY, W - 40, obsY);
  obsY += 10;

  if (comments.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text("Sin observaciones registradas para este período.", 40, obsY + 8);
    doc.setTextColor(15, 23, 42);
    obsY += 40;
  } else {
    autoTable(doc, {
      startY: obsY,
      head: [["Asignatura", "Comentario", "Fortalezas", "Por mejorar", "Conducta"]],
      body: comments.map((c) => [c.subject, c.comment || "—", c.strengths || "—", c.areas_to_improve || "—", c.conduct_rating || "—"]),
      styles: { fontSize: 8, cellPadding: 4, valign: "top" },
      headStyles: { fillColor: [15, 23, 42], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: { 0: { cellWidth: 90 }, 4: { cellWidth: 60 } },
      margin: { left: 40, right: 40 },
    });
    obsY = (doc as any).lastAutoTable.finalY + 10;
  }

  const sigY = obsY + 60;
  doc.line(60, sigY, 250, sigY);
  doc.line(W - 250, sigY, W - 60, sigY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Director(a)", 155, sigY + 14, { align: "center" });
  doc.text("Sello institucional", W - 155, sigY + 14, { align: "center" });

  const safe = d.student.name.replace(/[^a-z0-9]+/gi, "_");
  doc.save(`boletin_${safe}_${d.period.name.replace(/\s+/g, "_")}.pdf`);
}
