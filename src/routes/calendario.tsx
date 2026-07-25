import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getUnifiedCalendar, getMyCalendarSubscriptionUrl } from "@/lib/calendar.functions";
import { useAuth } from "@/hooks/use-auth";
import { CalendarDays, ArrowLeft, Rss, Copy } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/calendario")({
  head: () => ({ meta: [{ title: "Calendario — Class Center" }] }),
  component: CalendarPage,
});

const sourceColor: Record<string, string> = {
  institucional: "bg-red-100 text-red-800",
  evento: "bg-sky-100 text-sky-800",
  tarea: "bg-amber-100 text-amber-800",
};

function CalendarPage() {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  useEffect(() => { if (!loading && !user) nav({ to: "/auth" }); }, [user, loading, nav]);

  const fn = useServerFn(getUnifiedCalendar);
  const genUrl = useServerFn(getMyCalendarSubscriptionUrl);
  const { data = [], isLoading } = useQuery({
    queryKey: ["unified-cal"], queryFn: () => fn(), enabled: !!user,
  });

  const grouped = useMemo(() => {
    const m = new Map<string, any[]>();
    data.forEach((it: any) => {
      const key = (it.starts_at || "").slice(0, 10);
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(it);
    });
    return Array.from(m.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [data]);

  const mGen = useMutation({
    mutationFn: () => genUrl(),
    onSuccess: (r) => {
      const full = `${window.location.origin}${r.url}`;
      navigator.clipboard.writeText(full);
      toast.success("URL de suscripción copiada");
    },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Panel
          </Link>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <div className="font-display font-semibold">Calendario</div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl">Calendario unificado</h1>
            <p className="mt-1 text-sm text-muted-foreground">Feriados, eventos institucionales, actividades y entregas.</p>
          </div>
          <button onClick={() => mGen.mutate()}
            className="inline-flex items-center gap-2 rounded-md border border-input bg-white px-3 py-2 text-sm hover:bg-muted">
            <Rss className="h-4 w-4" /> Suscribir en mi calendario
          </button>
        </div>

        {isLoading ? (
          <div className="text-sm text-muted-foreground">Cargando…</div>
        ) : grouped.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            Sin eventos en el rango actual.
          </div>
        ) : (
          <div className="space-y-4">
            {grouped.map(([date, items]) => (
              <div key={date} className="rounded-lg border border-border bg-card p-4">
                <div className="mb-2 text-sm font-medium">
                  {new Date(date).toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                </div>
                <ul className="divide-y divide-border">
                  {items.map((it) => (
                    <li key={it.id} className="flex items-center gap-3 py-2">
                      <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${sourceColor[it.source] ?? "bg-muted"}`}>
                        {it.source}
                      </span>
                      <div className="flex-1">
                        <div className="font-medium text-sm">{it.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {it.category}{it.location ? ` · ${it.location}` : ""}
                        </div>
                      </div>
                      {it.link && (
                        <Link to={it.link as any} className="text-xs text-primary hover:underline">Abrir</Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
