import { Link } from "@tanstack/react-router";
import { useTenant } from "@/lib/tenant-context";
import { GraduationCap, Menu, X } from "lucide-react";
import { useState } from "react";
import { TenantPreviewSelector } from "@/components/tenant-preview-selector";

const nav = [
  { to: "/", label: "Inicio" },
  { to: "/institucional", label: "Institucional" },
  { to: "/oferta-academica", label: "Oferta Académica" },
  { to: "/admisiones", label: "Admisiones" },
  { to: "/contacto", label: "Contacto" },
] as const;

export function SiteHeader() {
  const { tenant } = useTenant();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          {tenant?.logo_url ? (
            <img src={tenant.logo_url} alt={tenant.name} className="h-9 w-9 rounded-md object-contain bg-card" />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </div>
          )}
          <div className="leading-tight">
            <div className="font-display text-base font-semibold text-foreground">
              {tenant?.name ?? "Class Center"}
            </div>
            <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
              Class Center
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-4 md:flex">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              className="text-sm text-foreground/75 transition-colors hover:text-foreground data-[status=active]:text-foreground data-[status=active]:font-medium"
            >
              {item.label}
            </Link>
          ))}
          <TenantPreviewSelector />
          <Link
            to="/auth"
            className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Portal
          </Link>
        </nav>

        <button
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label="Menú"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-border/60 bg-background md:hidden">
          <nav className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3">
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-2 text-sm text-foreground/80 hover:bg-muted"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/auth"
              onClick={() => setOpen(false)}
              className="mt-1 inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
            >
              Portal
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
