import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import {
  getMyNotificationPreferences,
  saveMyNotificationPreferences,
} from "@/lib/notifications.functions";
import { Bell, Mail, Moon, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/estudiante_/notificaciones")({
  head: () => ({ meta: [{ title: "Notificaciones — Class Center" }] }),
  component: NotificationsPrefs,
});

const KIND_LABELS: Record<string, string> = {
  academic: "Académico (tareas, calificaciones)",
  finance: "Finanzas (facturas, pagos)",
  communication: "Comunicación (mensajes, anuncios)",
  wellbeing: "Bienestar (citas, seguimiento)",
};

function NotificationsPrefs() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const qc = useQueryClient();
  const fnGet = useServerFn(getMyNotificationPreferences);
  const fnSave = useServerFn(saveMyNotificationPreferences);
  const { data } = useQuery({ queryKey: ["notification-prefs"], queryFn: () => fnGet(), enabled: !!user });

  const [form, setForm] = useState<any>(null);
  useEffect(() => { if (data) setForm({ ...data, email_kinds: data.email_kinds ?? [] }); }, [data]);

  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) setPermission("unsupported");
    else setPermission(Notification.permission);
  }, []);

  const save = useMutation({
    mutationFn: (v: any) => fnSave({ data: v }),
    onSuccess: () => { toast.success("Preferencias guardadas"); qc.invalidateQueries({ queryKey: ["notification-prefs"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  if (!form) return <AppShell title="Notificaciones" back="/estudiante"><div className="text-muted-foreground">Cargando…</div></AppShell>;

  const toggleKind = (k: string) => {
    const next = form.email_kinds.includes(k)
      ? form.email_kinds.filter((x: string) => x !== k)
      : [...form.email_kinds, k];
    setForm({ ...form, email_kinds: next });
  };

  async function requestPermission() {
    if (!("Notification" in window)) return;
    const r = await Notification.requestPermission();
    setPermission(r);
    if (r === "granted") toast.success("Notificaciones del navegador activadas");
    else if (r === "denied") toast.error("Permiso denegado. Habilítalo desde la configuración del navegador.");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    save.mutate({
      push_enabled: !!form.push_enabled,
      email_enabled: !!form.email_enabled,
      email_kinds: form.email_kinds,
      quiet_hours_start: form.quiet_hours_start ?? null,
      quiet_hours_end: form.quiet_hours_end ?? null,
    });
  }

  return (
    <AppShell title="Notificaciones" subtitle="Decide cómo quieres recibir tus avisos." back="/estudiante">
      <form onSubmit={onSubmit} className="max-w-2xl space-y-6">
        {/* Push */}
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary"><Bell className="h-5 w-5" /></div>
              <div>
                <div className="font-semibold">Notificaciones del navegador</div>
                <div className="text-sm text-muted-foreground">Recibe avisos en tiempo real mientras tienes la app abierta o en una pestaña.</div>
              </div>
            </div>
            <Switch checked={form.push_enabled} onChange={(v) => setForm({ ...form, push_enabled: v })} />
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-md border border-dashed border-border p-3 text-sm">
            {permission === "granted" ? (
              <><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Permiso del navegador concedido.</>
            ) : permission === "unsupported" ? (
              <><AlertCircle className="h-4 w-4 text-amber-600" /> Este navegador no admite notificaciones push.</>
            ) : permission === "denied" ? (
              <><AlertCircle className="h-4 w-4 text-destructive" /> El permiso está bloqueado. Cámbialo desde el candado de la barra de direcciones.</>
            ) : (
              <>
                <AlertCircle className="h-4 w-4 text-amber-600" />
                <span className="flex-1">Aún no has otorgado permiso al navegador.</span>
                <button type="button" onClick={requestPermission} className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90">
                  Activar
                </button>
              </>
            )}
          </div>
        </section>

        {/* Email */}
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary"><Mail className="h-5 w-5" /></div>
              <div>
                <div className="font-semibold">Resumen por correo</div>
                <div className="text-sm text-muted-foreground">Te enviaremos un correo cuando el colegio publique avisos importantes.</div>
              </div>
            </div>
            <Switch checked={form.email_enabled} onChange={(v) => setForm({ ...form, email_enabled: v })} />
          </div>
          {form.email_enabled && (
            <div className="mt-4 space-y-2">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Categorías</div>
              {Object.entries(KIND_LABELS).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={form.email_kinds.includes(k)} onChange={() => toggleKind(k)} />
                  {label}
                </label>
              ))}
              <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-300/40 bg-amber-50/40 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5" />
                <span>El envío por correo requiere que el colegio finalice la configuración de su dominio de envío. Mientras tanto, tu preferencia queda guardada.</span>
              </div>
            </div>
          )}
        </section>

        {/* Quiet hours */}
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary"><Moon className="h-5 w-5" /></div>
            <div className="flex-1">
              <div className="font-semibold">Horario silencioso</div>
              <div className="text-sm text-muted-foreground">No recibirás notificaciones push del navegador durante este rango.</div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  Desde
                  <select
                    value={form.quiet_hours_start ?? ""}
                    onChange={(e) => setForm({ ...form, quiet_hours_start: e.target.value === "" ? null : Number(e.target.value) })}
                    className="h-9 rounded-md border border-border bg-background px-2"
                  >
                    <option value="">—</option>
                    {Array.from({ length: 24 }).map((_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-2">
                  Hasta
                  <select
                    value={form.quiet_hours_end ?? ""}
                    onChange={(e) => setForm({ ...form, quiet_hours_end: e.target.value === "" ? null : Number(e.target.value) })}
                    className="h-9 rounded-md border border-border bg-background px-2"
                  >
                    <option value="">—</option>
                    {Array.from({ length: 24 }).map((_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
                  </select>
                </label>
              </div>
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={save.isPending}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            Guardar preferencias
          </button>
        </div>
      </form>
    </AppShell>
  );
}

function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition ${checked ? "bg-primary" : "bg-muted"}`}
    >
      <span className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition ${checked ? "translate-x-5" : "translate-x-0"}`} />
    </button>
  );
}
