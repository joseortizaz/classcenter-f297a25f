import { ArrowRight } from "lucide-react";
import { useTenant } from "@/lib/tenant-context";

export function SectionCTA() {
  const { layout } = useTenant();
  const title = layout?.cta_title ?? "¿Listos para conocer el colegio?";
  const body = layout?.cta_body ?? "Agenda una visita o solicita información de admisión.";
  const label = layout?.cta_button_label ?? "Solicitar información";
  const url = layout?.cta_button_url ?? "/admisiones";

  return (
    <section className="border-b border-border/60 bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="font-display text-3xl font-semibold sm:text-4xl">{title}</h2>
          {body && <p className="mt-3 max-w-2xl text-base text-primary-foreground/85">{body}</p>}
        </div>
        <a
          href={url}
          className="inline-flex items-center gap-2 rounded-md bg-background px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-background/90"
        >
          {label} <ArrowRight className="h-4 w-4" />
        </a>
      </div>
    </section>
  );
}
