import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useTenant } from "@/lib/tenant-context";
import { Compass, Target, Heart, Clock } from "lucide-react";

export const Route = createFileRoute("/institucional")({
  head: () => ({
    meta: [
      { title: "Institucional — Class Center" },
      { name: "description", content: "Historia, misión, visión y valores que guían nuestro proyecto educativo y la formación integral de cada estudiante." },
      { property: "og:title", content: "Institucional — Class Center" },
      { property: "og:description", content: "Historia, misión, visión y valores de nuestro centro educativo." },
      { property: "og:url", content: "https://classcenterdr.com/institucional" },
    ],
    links: [{ rel: "canonical", href: "https://classcenterdr.com/institucional" }],
  }),
  component: Page,
});

function Page() {
  const { tenant, institutional } = useTenant();
  if (!tenant) return null;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="border-b border-border/60 bg-secondary/40">
        <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6">
          <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Institucional</div>
          <h1 className="mt-2 font-display text-5xl font-semibold leading-tight sm:text-6xl">
            Quiénes somos
          </h1>
          {institutional?.history && (
            <p className="mt-6 text-lg leading-relaxed text-foreground/80">
              {institutional.history}
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="grid gap-6 md:grid-cols-2">
          {institutional?.mission && (
            <Card icon={Target} title="Misión" body={institutional.mission} />
          )}
          {institutional?.vision && (
            <Card icon={Compass} title="Visión" body={institutional.vision} />
          )}
          {institutional?.values_text && (
            <Card icon={Heart} title="Valores" body={institutional.values_text} />
          )}
          {institutional?.founded_year && (
            <Card icon={Clock} title="Fundación" body={`Fundado en ${institutional.founded_year}, con más de ${new Date().getFullYear() - institutional.founded_year} años formando estudiantes.`} />
          )}
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

function Card({ icon: Icon, title, body }: { icon: typeof Compass; title: string; body: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-7">
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <h2 className="mt-4 font-display text-2xl font-semibold">{title}</h2>
      <p className="mt-3 leading-relaxed text-foreground/80">{body}</p>
    </div>
  );
}
