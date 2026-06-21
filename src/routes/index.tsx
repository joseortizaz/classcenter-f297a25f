import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useTenant } from "@/lib/tenant-context";
import {
  DEFAULT_SECTIONS_ORDER,
  DEFAULT_SECTIONS_VISIBLE,
  type LayoutSectionKey,
} from "@/lib/tenant-context";
import { SectionGallery } from "@/components/landing/section-gallery";
import { SectionEvents } from "@/components/landing/section-events";
import { SectionTestimonials } from "@/components/landing/section-testimonials";
import { SectionCTA } from "@/components/landing/section-cta";
import { ArrowRight, Sparkles, BookOpen, Users, AlertCircle, Megaphone, Info } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Class Center — Inicio del colegio" },
      { name: "description", content: "Propuesta educativa, noticias y avisos del colegio. Conoce nuestra comunidad, niveles y vida institucional." },
      { property: "og:title", content: "Class Center — Inicio del colegio" },
      { property: "og:description", content: "Conoce la propuesta educativa, novedades y avisos del colegio." },
      { property: "og:url", content: "https://classcenterdr.com/" },
    ],
    links: [{ rel: "canonical", href: "https://classcenterdr.com/" }],
  }),
  component: Home,
});

function urgencyStyles(u: "info" | "importante" | "urgente") {
  if (u === "urgente") return "bg-destructive/10 text-destructive border-destructive/30";
  if (u === "importante") return "bg-accent/20 text-foreground border-accent/40";
  return "bg-primary/5 text-foreground border-primary/15";
}

function urgencyIcon(u: "info" | "importante" | "urgente") {
  if (u === "urgente") return <AlertCircle className="h-4 w-4" />;
  if (u === "importante") return <Megaphone className="h-4 w-4" />;
  return <Info className="h-4 w-4" />;
}

function Home() {
  const ctx = useTenant();
  const { tenant, news = [], announcements = [], institutional, layout } = ctx;

  if (!tenant) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md text-center">
          <h1 className="font-display text-3xl font-semibold">Colegio no encontrado</h1>
          <p className="mt-3 text-muted-foreground">El subdominio no coincide con ningún centro educativo registrado.</p>
        </div>
      </div>
    );
  }

  const order = (layout?.sections_order ?? DEFAULT_SECTIONS_ORDER) as LayoutSectionKey[];
  const visible = { ...DEFAULT_SECTIONS_VISIBLE, ...(layout?.sections_visible ?? {}) };
  const heroVariant = layout?.hero_variant ?? "gradient";

  const renderSection = (key: LayoutSectionKey) => {
    if (!visible[key]) return null;
    switch (key) {
      case "hero":
        return (
          <section key="hero" className="relative overflow-hidden border-b border-border/60">
            {heroVariant === "gradient" && (
              <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,oklch(0.76_0.09_80/0.18),transparent_60%),radial-gradient(ellipse_at_bottom_left,oklch(0.27_0.07_258/0.10),transparent_55%)]" />
            )}
            {heroVariant === "image" && tenant.hero_image_url && (
              <>
                <img src={tenant.hero_image_url} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
                <div className="absolute inset-0 -z-10 bg-gradient-to-r from-background/95 via-background/80 to-background/40" />
              </>
            )}
            {heroVariant === "solid" && <div className="absolute inset-0 -z-10 bg-primary/5" />}
            <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-28">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-medium text-foreground/80">
                  <Sparkles className="h-3.5 w-3.5 text-accent-foreground" />
                  {institutional?.founded_year
                    ? `Tradición educativa desde ${institutional.founded_year}`
                    : "Tradición educativa"}
                </div>
                <h1 className="mt-5 font-display text-5xl font-semibold leading-[1.05] text-foreground sm:text-6xl lg:text-7xl">
                  {tenant.name}
                  {tenant.tagline ? <span className="block mt-2 text-2xl font-normal text-muted-foreground sm:text-3xl">{tenant.tagline}</span> : null}
                </h1>
                {tenant.tagline && (
                  <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
                    {tenant.tagline}
                  </p>
                )}
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link to="/admisiones" className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
                    Solicita admisión <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link to="/oferta-academica" className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted">
                    Oferta académica
                  </Link>
                </div>
              </div>

              {visible.avisos && (
                <aside className="rounded-2xl border border-border bg-card p-6 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold">Avisos vigentes</h2>
                    <Megaphone className="h-5 w-5 text-accent-foreground" />
                  </div>
                  {announcements.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sin avisos por ahora.</p>
                  ) : (
                    <ul className="space-y-3">
                      {announcements.map((a) => (
                        <li key={a.id} className={`flex gap-3 rounded-lg border px-3 py-2.5 text-sm ${urgencyStyles(a.urgency)}`}>
                          <span className="mt-0.5">{urgencyIcon(a.urgency)}</span>
                          <div>
                            <div className="font-medium">{a.title}</div>
                            {a.body && <div className="mt-0.5 text-foreground/70">{a.body}</div>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </aside>
              )}
            </div>
          </section>
        );
      case "avisos":
        return null; // Rendered inside hero aside
      case "propuesta":
        if (!institutional?.mission) return null;
        return (
          <section key="propuesta" className="border-b border-border/60 bg-secondary/40">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
              <div className="grid gap-10 lg:grid-cols-3">
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Nuestra propuesta</div>
                  <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Una educación con sentido</h2>
                </div>
                <p className="lg:col-span-2 text-lg leading-relaxed text-foreground/80">{institutional.mission}</p>
              </div>
              <div className="mt-12 grid gap-6 sm:grid-cols-3">
                {[
                  { icon: BookOpen, title: "Currículo MINERD", desc: "Plan oficial enriquecido con inglés intensivo y formación STEM." },
                  { icon: Users, title: "Comunidad cercana", desc: "Grupos reducidos y acompañamiento personalizado a cada familia." },
                  { icon: Sparkles, title: "Formación integral", desc: "Arte, deporte, robótica y valores como parte del día a día." },
                ].map(({ icon: Icon, title, desc }) => (
                  <div key={title} className="rounded-xl border border-border bg-card p-6">
                    <Icon className="h-6 w-6 text-accent-foreground" />
                    <h3 className="mt-4 font-display text-lg font-semibold">{title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );
      case "galeria":
        return <SectionGallery key="galeria" />;
      case "eventos":
        return <SectionEvents key="eventos" />;
      case "testimonios":
        return <SectionTestimonials key="testimonios" />;
      case "cta":
        return <SectionCTA key="cta" />;
      case "noticias":
        return (
          <section key="noticias">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
              <div className="mb-8 flex items-end justify-between">
                <div>
                  <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Novedades</div>
                  <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Noticias recientes</h2>
                </div>
              </div>
              {news.length === 0 ? (
                <p className="text-muted-foreground">Aún no hay noticias publicadas.</p>
              ) : (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {news.map((n) => (
                    <article key={n.id} className="group rounded-xl border border-border bg-card p-6 transition-shadow hover:shadow-md">
                      <time className="text-xs uppercase tracking-wider text-muted-foreground">
                        {new Date(n.published_at).toLocaleDateString("es-DO", { day: "2-digit", month: "long", year: "numeric" })}
                      </time>
                      <h3 className="mt-2 font-display text-xl font-semibold leading-snug">{n.title}</h3>
                      {n.excerpt && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{n.excerpt}</p>}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      {order.map(renderSection)}
      <SiteFooter />
    </div>
  );
}
