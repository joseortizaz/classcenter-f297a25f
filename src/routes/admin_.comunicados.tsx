import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listAnnouncements, createMassAnnouncement, deleteAnnouncement } from "@/lib/admin-extras.functions";
import { ArrowLeft, Megaphone, Send, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin_/comunicados")({
  head: () => ({ meta: [{ title: "Comunicados masivos — Class Center" }] }),
  component: ComunicadosPage,
});

const ROLES = [
  { key: "admin", label: "Administradores" },
  { key: "secretary", label: "Secretaría" },
  { key: "teacher", label: "Profesores" },
  { key: "psychologist", label: "Psicólogos" },
  { key: "parent", label: "Padres" },
  { key: "student", label: "Estudiantes" },
] as const;

const urgencyColor: Record<string, string> = {
  info: "bg-sky-100 text-sky-700",
  importante: "bg-amber-100 text-amber-800",
  urgente: "bg-rose-100 text-rose-700",
};

function ComunicadosPage() {
  const qc = useQueryClient();
  const fnList = useServerFn(listAnnouncements);
  const fnCreate = useServerFn(createMassAnnouncement);
  const fnDelete = useServerFn(deleteAnnouncement);

  const { data = [], isLoading } = useQuery({ queryKey: ["mass-announcements"], queryFn: () => fnList() });
  const [selected, setSelected] = useState<string[]>([]);

  const mCreate = useMutation({
    mutationFn: (d: any) => fnCreate({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["mass-announcements"] }); toast.success("Comunicado enviado"); setSelected([]); },
    onError: (e: any) => toast.error(e.message),
  });
  const mDel = useMutation({
    mutationFn: (id: string) => fnDelete({ data: { id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["mass-announcements"] }); toast.success("Eliminado"); },
  });

  function toggle(role: string) {
    setSelected((p) => p.includes(role) ? p.filter((r) => r !== role) : [...p, role]);
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/admin" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Administración
          </Link>
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-primary" />
            <div className="font-display text-base font-semibold">Comunicados masivos</div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-2 rounded-lg border border-border bg-card p-5 h-fit">
          <h2 className="font-display text-lg">Nuevo comunicado</h2>
          <p className="text-xs text-muted-foreground mt-1">Llega vía notificación in-app y a la landing pública.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              mCreate.mutate({
                title: fd.get("title"),
                body: fd.get("body") || "",
                urgency: fd.get("urgency") || "info",
                audience_roles: selected,
                expires_at: fd.get("expires_at") || "",
              });
              (e.target as HTMLFormElement).reset();
            }}
            className="mt-4 space-y-3"
          >
            <input name="title" placeholder="Título" required maxLength={200}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <textarea name="body" placeholder="Mensaje" rows={5} maxLength={2000}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select name="urgency" defaultValue="info" className="rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="info">Informativo</option>
                <option value="importante">Importante</option>
                <option value="urgente">Urgente</option>
              </select>
              <input type="datetime-local" name="expires_at" title="Expira (opcional)"
                className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-1.5 flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Audiencia <span className="text-muted-foreground/70">(vacío = todos)</span></div>
              <div className="flex flex-wrap gap-1.5">
                {ROLES.map((r) => (
                  <button type="button" key={r.key} onClick={() => toggle(r.key)}
                    className={`rounded-full border px-2.5 py-1 text-xs ${selected.includes(r.key) ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background hover:bg-muted"}`}>
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
            <button disabled={mCreate.isPending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
              <Send className="h-4 w-4" /> {mCreate.isPending ? "Enviando…" : "Enviar"}
            </button>
          </form>
        </section>

        <section className="lg:col-span-3">
          <h2 className="font-display text-lg mb-3">Historial</h2>
          {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : (
            <ul className="space-y-2">
              {data.map((a: any) => (
                <li key={a.id} className="rounded-lg border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${urgencyColor[a.urgency] ?? "bg-muted"}`}>{a.urgency}</span>
                        <span className="font-medium">{a.title}</span>
                        <span className="text-[11px] text-muted-foreground">{new Date(a.created_at).toLocaleString()}</span>
                      </div>
                      {a.body && <p className="mt-1 text-sm text-muted-foreground line-clamp-3">{a.body}</p>}
                      <div className="mt-2 flex flex-wrap gap-1">
                        {(a.audience_roles ?? null) === null ? (
                          <span className="text-[11px] rounded-full bg-muted px-2 py-0.5 text-muted-foreground">Toda la comunidad</span>
                        ) : (a.audience_roles ?? []).map((r: string) => (
                          <span key={r} className="text-[11px] rounded-full bg-muted px-2 py-0.5">{ROLES.find((x) => x.key === r)?.label ?? r}</span>
                        ))}
                      </div>
                    </div>
                    <button onClick={() => mDel.mutate(a.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </li>
              ))}
              {data.length === 0 && <li className="rounded-lg border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">Aún no has enviado comunicados.</li>}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
