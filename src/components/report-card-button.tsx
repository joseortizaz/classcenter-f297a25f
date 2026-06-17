import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileDown, Loader2 } from "lucide-react";
import { listPeriods } from "@/lib/academic.functions";
import { getReportCardData } from "@/lib/report-card.functions";
import { downloadReportCardPdf } from "@/lib/report-card-pdf";
import { toast } from "sonner";

export function ReportCardButton({
  studentId,
  label = "Boletín PDF",
  className = "",
}: {
  studentId: string;
  label?: string;
  className?: string;
}) {
  const fnPeriods = useServerFn(listPeriods);
  const fnData = useServerFn(getReportCardData);
  const { data: periods = [] } = useQuery({ queryKey: ["periods"], queryFn: () => fnPeriods() });
  const active = periods.find((p: any) => p.is_active) ?? periods[0];
  const [periodId, setPeriodId] = useState<string>("");
  const selected = periodId || active?.id;
  const [loading, setLoading] = useState(false);

  async function download() {
    if (!selected) {
      toast.error("No hay período académico configurado");
      return;
    }
    setLoading(true);
    try {
      const data = await fnData({ data: { studentId, periodId: selected } });
      downloadReportCardPdf(data as any);
    } catch (e: any) {
      toast.error(e?.message ?? "No se pudo generar el boletín");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      {periods.length > 1 && (
        <select
          value={selected ?? ""}
          onChange={(e) => setPeriodId(e.target.value)}
          className="h-9 rounded-md border border-border bg-card px-2 text-sm"
        >
          {periods.map((p: any) => (
            <option key={p.id} value={p.id}>{p.name}{p.is_active ? " (activo)" : ""}</option>
          ))}
        </select>
      )}
      <button
        onClick={download}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
        {label}
      </button>
    </div>
  );
}
