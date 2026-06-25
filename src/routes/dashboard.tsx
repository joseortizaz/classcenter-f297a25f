import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { useTenant } from "@/lib/tenant-context";
import { supabase } from "@/integrations/supabase/client";
import { getMyRoles } from "@/lib/academic.functions";
import { GraduationCap, LogOut, BookOpen, Users, MessagesSquare, HeartPulse, Shield, UserCog, School, Wallet, Receipt, ClipboardList } from "lucide-react";
import { toast } from "sonner";
import { NotificationBell } from "@/components/notification-bell";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Panel — Class Center" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user, loading } = useAuth();
  const { tenant } = useTenant();
  const navigate = useNavigate();
  const fnRoles = useServerFn(getMyRoles);
  const { data: roleInfo } = useQuery({
    queryKey: ["my-roles"], queryFn: () => fnRoles(), enabled: !!user, retry: false,
  });

  useEffect(() => {
    if (loading) return;
    if (!user) { navigate({ to: "/auth" }); return; }
    (async () => {
      const { data: isSuper } = await supabase.rpc("is_super_admin", { _user_id: user.id });
      if (isSuper) navigate({ to: "/admin/inquilinos" });
    })();
  }, [user, loading, navigate]);

  async function logout() {
    await supabase.auth.signOut();
    toast.success("Sesión cerrada");
    navigate({ to: "/" });
  }

  if (loading || !user) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Cargando…</div>;
  }

  const name = (user.user_metadata?.full_name as string | undefined) ?? user.email;
  const roles = roleInfo?.roles ?? [];
  const has = (r: string) => roles.includes(r);
  const isAdmin = has("admin") || has("super_admin");

  const cards = [
    isAdmin && { to: "/admin", icon: Shield, title: "Administración", desc: "Usuarios, anuncios y contacto.", color: "primary" as const },
    isAdmin && { to: "/admin/academico", icon: School, title: "Gestión Académica", desc: "Períodos, asignaturas, clases y matrículas.", color: "primary" as const },
    isAdmin && { to: "/admin/finanzas", icon: Wallet, title: "Finanzas", desc: "Conceptos, facturas y cobros.", color: "primary" as const },
    has("teacher") && { to: "/profesor", icon: BookOpen, title: "Mis Clases", desc: "Asistencia, tareas y calificaciones.", color: "primary" as const },
    has("student") && { to: "/estudiante", icon: GraduationCap, title: "Mi Panel Académico", desc: "Tareas, notas y asistencia.", color: "primary" as const },
    has("parent") && { to: "/padre", icon: Users, title: "Portal de Padres", desc: "Sigue el progreso de tus hijos.", color: "primary" as const },
    (has("parent") || has("student")) && { to: "/mis-finanzas", icon: Receipt, title: "Mis Pagos", desc: "Estado de cuenta y facturas.", color: "primary" as const },
    has("psychologist") && { to: "/bienestar", icon: HeartPulse, title: "Bienestar Psicológico", desc: "Fichas, bitácora cifrada y derivaciones.", color: "wellbeing" as const },
    has("secretary") && { to: "/secretaria", icon: ClipboardList, title: "Secretaría Docente", desc: "Trámites, constancias, anuncios y agenda.", color: "primary" as const },
    { to: "/mensajes", icon: MessagesSquare, title: "Mensajes", desc: "Comunicación con la comunidad escolar.", color: "primary" as const },
  ].filter(Boolean) as { to: string; icon: any; title: string; desc: string; color: "primary" | "wellbeing" }[];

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
            <button
              onClick={logout}
              className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
            >
              <LogOut className="h-4 w-4" /> Salir
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Tu panel</div>
        <h1 className="mt-2 font-display text-4xl font-semibold">Hola, {name}</h1>
        <p className="mt-2 text-muted-foreground">
          {roles.length === 0
            ? "Aún no tienes un rol asignado. Pídele a un administrador del colegio que te asigne uno."
            : <>Roles activos: <span className="font-medium text-foreground">{roles.join(", ")}</span></>}
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c) => (
            <Link
              key={c.to}
              to={c.to as any}
              className={`group rounded-xl border p-6 transition hover:shadow-sm ${
                c.color === "wellbeing"
                  ? "border-wellbeing/30 bg-wellbeing/5 hover:border-wellbeing/60 hover:bg-wellbeing/10"
                  : "border-border bg-card hover:border-primary/40"
              }`}
            >
              <div className={`flex h-10 w-10 items-center justify-center rounded-md ${
                c.color === "wellbeing" ? "bg-wellbeing text-wellbeing-foreground" : "bg-primary/10 text-primary"
              }`}>
                <c.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold">{c.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{c.desc}</p>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
