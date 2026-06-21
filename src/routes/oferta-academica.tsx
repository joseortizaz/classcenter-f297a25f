import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useTenant } from "@/lib/tenant-context";

export const Route = createFileRoute("/oferta-academica")({
  head: () => ({
    meta: [
      { title: "Oferta Académica — Class Center" },
      { name: "description", content: "Niveles de Preescolar, Primaria y Secundaria con currículo oficial enriquecido y actividades extracurriculares para todas las edades." },
      { property: "og:title", content: "Oferta Académica — Class Center" },
      { property: "og:description", content: "Niveles educativos y actividades extracurriculares del colegio." },
      { property: "og:url", content: "https://classcenterdr.com/oferta-academica" },
    ],
    links: [{ rel: "canonical", href: "https://classcenterdr.com/oferta-academica" }],
  }),
  component: Page,
});

const levelLabels: Record<string, string> = {
  preescolar: "Preescolar",
  primaria: "Primaria",
  secundaria: "Secundaria",
  extracurricular: "Extracurriculares",
};

function Page() {
  const { offerings = [] } = useTenant();
  const niveles = offerings.filter((o) => o.level !== "extracurricular");
  const extras = offerings.filter((o) => o.level === "extracurricular");

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="border-b border-border/60 bg-secondary/40">
        <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6">
          <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Oferta Académica</div>
          <h1 className="mt-2 font-display text-5xl font-semibold leading-tight sm:text-6xl">
            Niveles y programas
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-foreground/75">
            Plan de estudios alineado al MINERD, enriquecido con programas propios que impulsan el pensamiento crítico, la creatividad y el bilingüismo.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-display text-3xl font-semibold">Niveles educativos</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {niveles.map((n) => (
            <div key={n.id} className="rounded-xl border border-border bg-card p-7">
              <div className="text-xs uppercase tracking-[0.15em] text-accent-foreground">
                {levelLabels[n.level]}
              </div>
              <h3 className="mt-2 font-display text-2xl font-semibold">{n.name}</h3>
              {n.age_range && (
                <div className="mt-1 text-sm text-muted-foreground">{n.age_range}</div>
              )}
              {n.description && (
                <p className="mt-4 text-sm leading-relaxed text-foreground/80">{n.description}</p>
              )}
            </div>
          ))}
        </div>

        {extras.length > 0 && (
          <>
            <h2 className="mt-16 font-display text-3xl font-semibold">Actividades extracurriculares</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {extras.map((e) => (
                <div key={e.id} className="rounded-lg border border-border bg-card p-5">
                  <h3 className="font-display text-lg font-semibold">{e.name}</h3>
                  {e.description && (
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{e.description}</p>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <SiteFooter />
    </div>
  );
}
