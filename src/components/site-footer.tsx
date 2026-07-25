import { Link } from "@tanstack/react-router";
import { useTenant } from "@/lib/tenant-context";
import { Mail, Phone, MapPin } from "lucide-react";

export function SiteFooter() {
  const { tenant } = useTenant();
  return (
    <footer className="border-t border-border/60 bg-primary text-primary-foreground/85">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <div className="font-display text-xl font-semibold text-primary-foreground">
            {tenant?.name ?? "Colegio"}
          </div>
          {tenant?.tagline && (
            <p className="mt-2 max-w-xs text-sm text-primary-foreground/70">
              {tenant.tagline}
            </p>
          )}
        </div>
        <div className="space-y-2 text-sm">
          <div className="mb-2 text-xs uppercase tracking-[0.15em] text-accent">
            Contacto
          </div>
          {tenant?.contact_email && (
            <div className="flex items-center gap-2"><Mail className="h-4 w-4" /> {tenant.contact_email}</div>
          )}
          {tenant?.contact_phone && (
            <div className="flex items-center gap-2"><Phone className="h-4 w-4" /> {tenant.contact_phone}</div>
          )}
          {tenant?.address && (
            <div className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4" /> {tenant.address}</div>
          )}
        </div>
        <div className="text-sm">
          <div className="mb-2 text-xs uppercase tracking-[0.15em] text-accent">
            Class Center
          </div>
          <p className="text-primary-foreground/70">
            Plataforma de gestión integral para centros educativos en la República Dominicana, alineada a los lineamientos del MINERD.
          </p>
        </div>
      </div>
      <div className="border-t border-primary-foreground/10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-primary-foreground/60 sm:flex-row sm:px-6">
          <span>© {new Date().getFullYear()} {tenant?.name ?? "Class Center"}. Todos los derechos reservados.</span>
          <div className="flex items-center gap-4">
            <Link to="/reportar" className="hover:text-primary-foreground">Buzón anónimo</Link>
            <Link to="/seguimiento" className="hover:text-primary-foreground">Seguimiento</Link>
            <Link to="/confianza" className="hover:text-primary-foreground">Confianza y privacidad</Link>
            <span>Hecho con Class Center</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
