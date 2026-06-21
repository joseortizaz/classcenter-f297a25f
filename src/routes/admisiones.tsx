import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useTenant } from "@/lib/tenant-context";
import { CheckCircle2, FileText, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/admisiones")({
  head: () => ({
    meta: [
      { title: "Admisiones — Class Center" },
      { name: "description", content: "Conoce el proceso de inscripción, los requisitos, costos y fechas clave para unirte a nuestra comunidad educativa." },
      { property: "og:title", content: "Admisiones — Class Center" },
      { property: "og:description", content: "Proceso de inscripción, requisitos y costos para unirte a nuestra comunidad educativa." },
      { property: "og:url", content: "https://classcenterdr.com/admisiones" },
    ],
    links: [{ rel: "canonical", href: "https://classcenterdr.com/admisiones" }],
  }),
  component: Page,
});

function Page() {
  const { admissions } = useTenant();

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="border-b border-border/60 bg-secondary/40">
        <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6">
          <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Admisiones</div>
          <h1 className="mt-2 font-display text-5xl font-semibold leading-tight sm:text-6xl">
            Únete a nuestra comunidad
          </h1>
          {admissions?.intro && (
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-foreground/80">
              {admissions.intro}
            </p>
          )}
          <Link
            to="/contacto"
            className="mt-8 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Solicitar información <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {admissions?.process_steps && admissions.process_steps.length > 0 && (
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <h2 className="font-display text-3xl font-semibold">Proceso de inscripción</h2>
          <ol className="mt-8 space-y-4">
            {admissions.process_steps.map((s) => (
              <li key={s.step} className="flex gap-5 rounded-xl border border-border bg-card p-6">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-display text-lg font-semibold text-primary-foreground">
                  {s.step}
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {admissions?.costs && admissions.costs.length > 0 && (
        <section className="border-y border-border/60 bg-secondary/40">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
            <h2 className="font-display text-3xl font-semibold">Costos del año escolar</h2>
            <div className="mt-8 overflow-hidden rounded-xl border border-border bg-card">
              <table className="w-full">
                <tbody>
                  {admissions.costs.map((c, i) => (
                    <tr key={i} className="border-b border-border last:border-0">
                      <td className="px-6 py-4 text-foreground/80">{c.concept}</td>
                      <td className="px-6 py-4 text-right font-display text-lg font-semibold">{c.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Los costos pueden estar sujetos a actualización anual conforme a normativa vigente.
            </p>
          </div>
        </section>
      )}

      {admissions?.requirements && admissions.requirements.length > 0 && (
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <h2 className="font-display text-3xl font-semibold">Requisitos de inscripción</h2>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {admissions.requirements.map((r, i) => (
              <li key={i} className="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent-foreground" />
                <span className="text-sm text-foreground/80">{r}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex items-center gap-3 rounded-xl border border-accent/40 bg-accent/10 p-5 text-sm">
            <FileText className="h-5 w-5 text-accent-foreground" />
            <span>
              Para iniciar formalmente el proceso, escríbenos a{" "}
              <a className="font-medium underline" href={`mailto:${admissions.contact_email ?? ""}`}>
                {admissions.contact_email}
              </a>
              .
            </span>
          </div>
        </section>
      )}

      <SiteFooter />
    </div>
  );
}
