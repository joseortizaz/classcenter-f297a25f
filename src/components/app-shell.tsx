import { Link, useNavigate } from "@tanstack/react-router";
import { GraduationCap, LogOut, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/lib/tenant-context";
import { NotificationBell } from "@/components/notification-bell";
import { toast } from "sonner";
import type { ReactNode } from "react";

export function AppShell({
  title,
  subtitle,
  back = "/dashboard",
  children,
  actions,
}: {
  title: string;
  subtitle?: string;
  back?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const { tenant } = useTenant();
  const navigate = useNavigate();
  async function logout() {
    await supabase.auth.signOut();
    toast.success("Sesión cerrada");
    navigate({ to: "/" });
  }
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-semibold">{tenant?.name ?? "Class Center"}</div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Portal Privado</div>
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link to={back as any} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
              <ArrowLeft className="h-4 w-4" /> Volver
            </Link>
            <button onClick={logout} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
              <LogOut className="h-4 w-4" /> Salir
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-semibold">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {actions}
        </div>
        <div className="mt-8">{children}</div>
      </main>
    </div>
  );
}
