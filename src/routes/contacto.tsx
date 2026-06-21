import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useTenant } from "@/lib/tenant-context";
import { sendContactRequest } from "@/lib/tenant.functions";
import { Mail, Phone, MapPin, Send } from "lucide-react";

export const Route = createFileRoute("/contacto")({
  head: () => ({
    meta: [
      { title: "Contacto — Class Center" },
      { name: "description", content: "Escríbenos para conocer el colegio, agendar una visita o resolver dudas sobre admisiones, niveles educativos y servicios." },
      { property: "og:title", content: "Contacto — Class Center" },
      { property: "og:description", content: "Datos de contacto y formulario para escribirnos." },
      { property: "og:url", content: "https://classcenterdr.com/contacto" },
    ],
    links: [{ rel: "canonical", href: "https://classcenterdr.com/contacto" }],
  }),
  component: Page,
});

function Page() {
  const { tenant } = useTenant();
  const send = useServerFn(sendContactRequest);
  const [submitting, setSubmitting] = useState(false);

  if (!tenant) return null;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setSubmitting(true);
    try {
      await send({
        data: {
          tenantId: tenant!.id,
          name: String(fd.get("name") ?? "").trim(),
          email: String(fd.get("email") ?? "").trim(),
          phone: String(fd.get("phone") ?? "").trim(),
          subject: String(fd.get("subject") ?? "").trim(),
          message: String(fd.get("message") ?? "").trim(),
        },
      });
      toast.success("Mensaje enviado. Te contactaremos pronto.");
      (e.target as HTMLFormElement).reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No pudimos enviar el mensaje.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

  const businessLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: tenant.name,
    ...(tenant.contact_email ? { email: tenant.contact_email } : {}),
    ...(tenant.contact_phone ? { telephone: tenant.contact_phone } : {}),
    ...(tenant.address ? { address: { "@type": "PostalAddress", streetAddress: tenant.address } } : {}),
    url: "https://classcenterdr.com/contacto",
  };

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(businessLd) }} />

      <section className="border-b border-border/60 bg-secondary/40">
        <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6">
          <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Contacto</div>
          <h1 className="mt-2 font-display text-5xl font-semibold leading-tight sm:text-6xl">
            Hablemos
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-foreground/75">
            Cuéntanos cómo podemos ayudarte. Nuestro equipo te responderá en menos de 24 horas hábiles.
          </p>
        </div>
      </section>


      <section className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-6">
          {tenant.contact_email && (
            <InfoRow icon={Mail} label="Correo" value={tenant.contact_email} href={`mailto:${tenant.contact_email}`} />
          )}
          {tenant.contact_phone && (
            <InfoRow icon={Phone} label="Teléfono" value={tenant.contact_phone} href={`tel:${tenant.contact_phone}`} />
          )}
          {tenant.address && (
            <InfoRow icon={MapPin} label="Dirección" value={tenant.address} />
          )}
        </div>

        <form onSubmit={onSubmit} className="rounded-2xl border border-border bg-card p-7 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre completo" name="name" required maxLength={120} />
            <Field label="Correo electrónico" name="email" type="email" required maxLength={255} />
            <Field label="Teléfono" name="phone" maxLength={40} />
            <Field label="Asunto" name="subject" maxLength={160} />
          </div>
          <label className="mt-4 block">
            <span className="text-sm font-medium text-foreground/80">Mensaje</span>
            <textarea
              name="message"
              required
              maxLength={2000}
              rows={5}
              className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="mt-6 inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {submitting ? "Enviando…" : "Enviar mensaje"}
          </button>
        </form>
      </section>

      <SiteFooter />
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, href }: { icon: typeof Mail; label: string; value: string; href?: string }) {
  const content = (
    <div className="flex items-start gap-4 rounded-xl border border-border bg-card p-5">
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <div className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{label}</div>
        <div className="mt-1 text-foreground">{value}</div>
      </div>
    </div>
  );
  return href ? <a href={href} className="block transition-shadow hover:shadow-sm">{content}</a> : content;
}

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-foreground/80">{label}{props.required && <span className="text-destructive"> *</span>}</span>
      <input
        {...props}
        className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none ring-ring focus:ring-2"
      />
    </label>
  );
}
