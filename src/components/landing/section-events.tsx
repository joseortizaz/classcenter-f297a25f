import { Calendar, MapPin } from "lucide-react";
import { useTenant } from "@/lib/tenant-context";

export function SectionEvents() {
  const { events = [] } = useTenant();
  if (events.length === 0) return null;

  return (
    <section className="border-b border-border/60 bg-secondary/30">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-8">
          <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Calendario</div>
          <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Próximos eventos</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => {
            const d = new Date(e.starts_at);
            return (
              <article key={e.id} className="flex gap-4 rounded-xl border border-border bg-card p-5">
                <div className="flex h-16 w-16 flex-shrink-0 flex-col items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <div className="text-[10px] uppercase tracking-wider">
                    {d.toLocaleString("es-DO", { month: "short" })}
                  </div>
                  <div className="font-display text-2xl font-semibold leading-none">{d.getDate()}</div>
                </div>
                <div className="min-w-0 flex-1">
                  {e.category && (
                    <div className="text-[10px] uppercase tracking-wider text-accent-foreground">{e.category}</div>
                  )}
                  <h3 className="mt-0.5 font-display text-base font-semibold leading-snug">{e.title}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />
                      {d.toLocaleString("es-DO", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    {e.location && (
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{e.location}</span>
                    )}
                  </div>
                  {e.description && (
                    <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{e.description}</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
