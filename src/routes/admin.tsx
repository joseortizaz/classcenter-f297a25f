import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import {
  listTenantUsers, createTenantUser, assignRole, revokeRole,
  listContentSummary, listContactRequests, createAnnouncement,
} from "@/lib/admin.functions";
import { ArrowLeft, Shield, Users, Megaphone, Mail, Plus, X, GraduationCap, BarChart3, CalendarDays, FileText } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Administración — Class Center" }] }),
  component: AdminPanel,
});

type Tab = "usuarios" | "anuncios" | "contactos";

const ROLES = ["admin", "secretary", "psychologist", "teacher", "parent", "student"] as const;
const roleLabel: Record<string, string> = {
  super_admin: "Super Admin", admin: "Administrador", secretary: "Secretaría",
  psychologist: "Psicólogo/a", teacher: "Profesor/a", parent: "Padre/Madre", student: "Estudiante",
};
const roleColor: Record<string, string> = {
  super_admin: "bg-rose-100 text-rose-700",
  admin: "bg-primary/10 text-primary",
  secretary: "bg-indigo-100 text-indigo-700",
  psychologist: "bg-emerald-100 text-emerald-700",
  teacher: "bg-amber-100 text-amber-800",
  parent: "bg-sky-100 text-sky-700",
  student: "bg-slate-100 text-slate-700",
};

function AdminPanel() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("usuarios");

  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const fnSummary = useServerFn(listContentSummary);
  const { data: summary, isError, error } = useQuery({
    queryKey: ["admin-summary"],
    queryFn: () => fnSummary(),
    enabled: !!user,
    retry: false,
  });

  if (isError) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md text-center">
          <Shield className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-3 font-display text-2xl">Acceso restringido</h1>
          <p className="mt-2 text-sm text-muted-foreground">{(error as any)?.message ?? "Solo administradores."}</p>
          <Link to="/dashboard" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">Volver al panel</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Panel
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Shield className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-semibold">Administración</div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Class Center</div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-4 flex flex-wrap justify-end gap-2">
          <Link to="/admin/calendario" className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted">
            <CalendarDays className="h-4 w-4" /> Calendario académico
          </Link>
          <Link to="/admin/comunicados" className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted">
            <Megaphone className="h-4 w-4" /> Comunicados masivos
          </Link>
          <Link to="/admin/boletin" className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted">
            <FileText className="h-4 w-4" /> Plantilla de boletín
          </Link>
          <Link to="/admin/reportes" className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted">
            <BarChart3 className="h-4 w-4" /> Reportes y datos
          </Link>
          <Link to="/admin/landing" className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted">
            <Megaphone className="h-4 w-4" /> Personalizar landing
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat icon={Users} label="Usuarios" value="—" />
          <Stat icon={Megaphone} label="Anuncios" value={summary?.announcements ?? "—"} />
          <Stat icon={GraduationCap} label="Oferta académica" value={summary?.offerings ?? "—"} />
          <Stat icon={Mail} label="Contactos" value={summary?.contact_requests ?? "—"} />
        </div>

        <div className="mt-8 flex gap-1 border-b border-border">
          {([
            ["usuarios", "Usuarios y roles"],
            ["anuncios", "Anuncios"],
            ["contactos", "Solicitudes de contacto"],
          ] as [Tab, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {tab === "usuarios" && <UsersPanel />}
          {tab === "anuncios" && <AnnouncementsPanel />}
          {tab === "contactos" && <ContactsPanel />}
        </div>
      </main>
    </div>
  );
}

function Stat({ icon: Icon, label, value }: any) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className="mt-1 font-display text-2xl">{value}</div>
    </div>
  );
}

// =============== USERS ===============
function UsersPanel() {
  const qc = useQueryClient();
  const fnList = useServerFn(listTenantUsers);
  const fnCreate = useServerFn(createTenantUser);
  const fnAssign = useServerFn(assignRole);
  const fnRevoke = useServerFn(revokeRole);
  const [open, setOpen] = useState(false);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users"], queryFn: () => fnList(),
  });

  const create = useMutation({
    mutationFn: (d: any) => fnCreate({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); setOpen(false); toast.success("Usuario creado"); },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  const assign = useMutation({
    mutationFn: (v: any) => fnAssign({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-users"] }),
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  const revoke = useMutation({
    mutationFn: (v: any) => fnRevoke({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-users"] }),
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });

  return (
    <>
      <div className="mb-3 flex justify-end">
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" /> Nuevo usuario
        </button>
      </div>
      {isLoading ? (
        <div className="text-sm text-muted-foreground">Cargando…</div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Nombre</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Roles</th>
                <th className="px-4 py-3 font-medium">Asignar</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u: any) => (
                <tr key={u.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium">{u.full_name ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {u.roles.length === 0 ? <span className="text-xs text-muted-foreground">Sin rol</span> :
                        u.roles.map((r: string) => (
                          <span key={r} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${roleColor[r] ?? "bg-muted"}`}>
                            {roleLabel[r] ?? r}
                            <button onClick={() => revoke.mutate({ user_id: u.id, role: r })} className="opacity-60 hover:opacity-100">
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const v = e.target.value;
                        if (!v) return;
                        assign.mutate({ user_id: u.id, role: v });
                        e.currentTarget.value = "";
                      }}
                      className="rounded-md border border-input bg-background px-2 py-1 text-xs"
                    >
                      <option value="">+ rol…</option>
                      {ROLES.filter((r) => !u.roles.includes(r)).map((r) => (
                        <option key={r} value={r}>{roleLabel[r]}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              create.mutate(Object.fromEntries(fd.entries()));
            }}
            className="w-full max-w-md rounded-lg bg-card p-6 shadow-xl"
          >
            <h2 className="font-display text-xl">Nuevo usuario</h2>
            <div className="mt-4 space-y-3">
              <Input name="full_name" label="Nombre completo" required />
              <Input name="email" type="email" label="Email" required />
              <Input name="password" type="password" label="Contraseña (mín. 8)" required minLength={8} />
              <div>
                <label className="block text-xs font-medium text-muted-foreground">Rol inicial</label>
                <select name="role" defaultValue="teacher" className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  {ROLES.map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
                </select>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
              <button disabled={create.isPending} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
                {create.isPending ? "Creando…" : "Crear usuario"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

function Input({ label, ...props }: any) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground">{label}</label>
      <input {...props} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
    </div>
  );
}

// =============== ANNOUNCEMENTS ===============
function AnnouncementsPanel() {
  const fn = useServerFn(createAnnouncement);
  const mut = useMutation({
    mutationFn: (d: any) => fn({ data: d }),
    onSuccess: () => toast.success("Anuncio publicado"),
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        mut.mutate({
          title: fd.get("title"),
          body: fd.get("body"),
          urgency: fd.get("urgency") || "info",
        });
        (e.target as HTMLFormElement).reset();
      }}
      className="max-w-xl rounded-lg border border-border bg-card p-6"
    >
      <h2 className="font-display text-lg">Publicar anuncio</h2>
      <p className="mt-1 text-xs text-muted-foreground">Aparecerá en la landing pública del colegio.</p>
      <div className="mt-4 space-y-3">
        <Input name="title" label="Título" required maxLength={200} />
        <div>
          <label className="block text-xs font-medium text-muted-foreground">Cuerpo</label>
          <textarea name="body" rows={4} maxLength={2000} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-muted-foreground">Urgencia</label>
          <select name="urgency" defaultValue="info" className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="info">Informativo</option>
            <option value="importante">Importante</option>
            <option value="urgente">Urgente</option>
          </select>
        </div>
      </div>
      <button disabled={mut.isPending} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
        {mut.isPending ? "Publicando…" : "Publicar"}
      </button>
    </form>
  );
}

// =============== CONTACT REQUESTS ===============
function ContactsPanel() {
  const fn = useServerFn(listContactRequests);
  const { data = [], isLoading } = useQuery({ queryKey: ["admin-contacts"], queryFn: () => fn() });
  if (isLoading) return <div className="text-sm text-muted-foreground">Cargando…</div>;
  if (data.length === 0) return <div className="rounded-lg border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">Sin solicitudes.</div>;
  return (
    <div className="space-y-2">
      {data.map((c: any) => (
        <article key={c.id} className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-medium">{c.name} <span className="text-xs text-muted-foreground">· {c.email}</span></div>
              {c.subject && <div className="text-sm text-muted-foreground">{c.subject}</div>}
            </div>
            <div className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString("es-DO")}</div>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm">{c.message}</p>
          {c.phone && <div className="mt-1 text-xs text-muted-foreground">Tel: {c.phone}</div>}
        </article>
      ))}
    </div>
  );
}
