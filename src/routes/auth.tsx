import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/hooks/use-auth";
import { useTenant } from "@/lib/tenant-context";
import { GraduationCap, Mail, Lock, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Portal — Class Center" },
      { name: "description", content: "Acceso al portal de estudiantes, padres y personal." },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { tenant } = useTenant();
  const [mode, setMode] = useState<Mode>("signin");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    (async () => {
      const { data: isSuper } = await supabase.rpc("is_super_admin", { _user_id: user.id });
      navigate({ to: isSuper ? "/admin/inquilinos" : "/dashboard" });
    })();
  }, [user, loading, navigate]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const fullName = String(fd.get("fullName") ?? "").trim();
    setSubmitting(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: fullName },
          },
        });
        if (error) throw error;
        toast.success("Cuenta creada. Revisa tu correo si necesitas confirmación.");
      } else if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Bienvenido");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success("Te enviamos un correo con instrucciones.");
        setMode("signin");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Algo salió mal.");
    } finally {
      setSubmitting(false);
    }
  }

  async function googleSignIn() {
    setSubmitting(true);
    const r = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (r.error) {
      toast.error(r.error.message ?? "No se pudo iniciar con Google");
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="hidden flex-col justify-between bg-primary p-12 text-primary-foreground lg:flex">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-base font-semibold">{tenant?.name ?? "Class Center"}</div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-primary-foreground/60">Portal Privado</div>
          </div>
        </Link>
        <div className="max-w-md">
          <h1 className="font-display text-5xl font-semibold leading-tight">
            La comunidad educativa, en un solo lugar.
          </h1>
          <p className="mt-5 text-primary-foreground/75">
            Calificaciones, tareas, comunicación con profesores y la gestión completa del centro educativo.
          </p>
        </div>
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-primary-foreground/70 hover:text-primary-foreground">
          <ArrowLeft className="h-4 w-4" /> Volver al sitio público
        </Link>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center bg-background px-4 py-12 sm:px-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <ArrowLeft className="h-4 w-4" /> Volver
            </Link>
          </div>

          <h2 className="font-display text-3xl font-semibold">
            {mode === "signin" ? "Bienvenido de vuelta" : mode === "signup" ? "Crear cuenta" : "Recuperar acceso"}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {mode === "signin" && "Ingresa con tu correo institucional o Google."}
            {mode === "signup" && "Regístrate para acceder al portal."}
            {mode === "forgot" && "Te enviaremos un enlace para restablecer tu contraseña."}
          </p>

          {mode !== "forgot" && (
            <>
              <button
                onClick={googleSignIn}
                disabled={submitting}
                type="button"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md border border-border bg-background px-4 py-2.5 text-sm font-medium hover:bg-muted disabled:opacity-50"
              >
                <GoogleIcon /> Continuar con Google
              </button>
              <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider text-muted-foreground">
                <div className="h-px flex-1 bg-border" /> o con correo <div className="h-px flex-1 bg-border" />
              </div>
            </>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            {mode === "signup" && (
              <Input name="fullName" label="Nombre completo" required />
            )}
            <Input name="email" type="email" label="Correo" icon={Mail} required />
            {mode !== "forgot" && (
              <Input name="password" type="password" label="Contraseña" icon={Lock} required minLength={6} />
            )}
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {submitting ? "Procesando…" : mode === "signin" ? "Entrar" : mode === "signup" ? "Crear cuenta" : "Enviar correo"}
            </button>
          </form>

          <div className="mt-6 space-y-2 text-center text-sm">
            {mode === "signin" && (
              <>
                <button onClick={() => setMode("forgot")} className="text-muted-foreground hover:text-foreground">
                  ¿Olvidaste tu contraseña?
                </button>
                <div className="text-muted-foreground">
                  ¿No tienes cuenta?{" "}
                  <button onClick={() => setMode("signup")} className="font-medium text-foreground underline">
                    Regístrate
                  </button>
                </div>
              </>
            )}
            {mode !== "signin" && (
              <button onClick={() => setMode("signin")} className="text-muted-foreground hover:text-foreground">
                ← Volver a iniciar sesión
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function Input({
  label, icon: Icon, ...props
}: { label: string; icon?: typeof Mail } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-foreground/80">{label}</span>
      <div className="relative mt-1.5">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        )}
        <input
          {...props}
          className={`w-full rounded-md border border-input bg-background py-2 text-sm outline-none ring-ring focus:ring-2 ${Icon ? "pl-9 pr-3" : "px-3"}`}
        />
      </div>
    </label>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden>
      <path fill="#EA4335" d="M12 11v3.8h5.4c-.2 1.4-1.6 4-5.4 4-3.3 0-5.9-2.7-5.9-6s2.6-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 4.1 14.6 3 12 3 6.9 3 2.8 7.1 2.8 12.2S6.9 21.4 12 21.4c6.9 0 9.5-4.8 9.5-7.3 0-.5-.1-.9-.1-1.3H12z"/>
    </svg>
  );
}
