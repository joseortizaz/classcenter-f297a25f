import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useTenant } from "@/lib/tenant-context";
import { supabase } from "@/integrations/supabase/client";
import { GraduationCap, LogOut, BookOpen, ClipboardList, Users, Wallet, MessagesSquare, HeartPulse, Shield } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Panel — Class Center" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user, loading } = useAuth();
  const { tenant } = useTenant();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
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
            <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
              <Shield className="h-4 w-4" /> Admin
            </Link>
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
          Estamos preparando tus módulos. Pronto verás aquí toda tu actividad escolar.
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => (
            <ComingSoonCard key={m.title} {...m} />
          ))}
        </div>

        <Link
          to="/bienestar"
          className="mt-10 block rounded-2xl border border-wellbeing/30 bg-wellbeing/5 p-6 transition hover:border-wellbeing/60 hover:bg-wellbeing/10"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-wellbeing text-wellbeing-foreground">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold">Bienestar Psicológico</h2>
              <p className="text-sm text-muted-foreground">
                Fichas, bitácora cifrada AES-256, semáforo y derivaciones con firma digital.
              </p>
            </div>
          </div>
        </Link>

      </main>
    </div>
  );
}

const modules = [
  { icon: BookOpen, title: "Académico", desc: "Calificaciones, boletas y asistencia." },
  { icon: ClipboardList, title: "Aula Virtual", desc: "Materiales, tareas y foros." },
  { icon: Wallet, title: "Finanzas", desc: "Estado de cuenta y recibos." },
  { icon: MessagesSquare, title: "Comunicación", desc: "Mensajes con profesores y administración." },
  { icon: Users, title: "Gestión de Clases", desc: "Para el equipo docente." },
];

function ComingSoonCard({ icon: Icon, title, desc }: typeof modules[number]) {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 font-display text-lg font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
      <div className="mt-4 inline-block rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-secondary-foreground">
        Próximamente
      </div>
    </div>
  );
}
