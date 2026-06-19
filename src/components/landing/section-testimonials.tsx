import { Quote } from "lucide-react";
import { useTenant } from "@/lib/tenant-context";

export function SectionTestimonials() {
  const { testimonials = [] } = useTenant();
  if (testimonials.length === 0) return null;

  return (
    <section className="border-b border-border/60">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-8">
          <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Comunidad</div>
          <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Lo que dicen las familias</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((t) => (
            <figure key={t.id} className="relative rounded-2xl border border-border bg-card p-6">
              <Quote className="absolute right-5 top-5 h-6 w-6 text-accent/40" />
              <blockquote className="text-sm leading-relaxed text-foreground/85">"{t.quote}"</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                {t.avatar_url ? (
                  <img src={t.avatar_url} alt={t.author_name} className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
                    {t.author_name.charAt(0)}
                  </div>
                )}
                <div className="leading-tight">
                  <div className="text-sm font-medium">{t.author_name}</div>
                  {t.author_role && <div className="text-xs text-muted-foreground">{t.author_role}</div>}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
