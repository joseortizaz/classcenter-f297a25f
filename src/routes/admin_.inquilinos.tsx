import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import {
  listTenants, createTenant, updateTenant, setTenantActive, setTenantArchived, uploadTenantAsset,
} from "@/lib/superadmin.functions";
import { ArrowLeft, Building2, Plus, Power, PowerOff, Pencil, X, Users, GraduationCap, Search, Upload, ImageIcon, Archive, ArchiveRestore } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin_/inquilinos")({
  head: () => ({ meta: [{ title: "Inquilinos — Super Admin" }] }),
  component: TenantsPanel,
});

type TenantRow = {
  id: string; name: string; slug: string; tagline: string | null;
  contact_email: string | null; contact_phone: string | null; address: string | null;
  primary_color: string | null; accent_color: string | null;
  logo_url: string | null; hero_image_url: string | null;
  is_active: boolean; archived_at: string | null; created_at: string;
  _users: number; _classes: number;
};

type StatusFilter = "all" | "active" | "suspended" | "archived";

const empty = {
  name: "", slug: "", tagline: "", contact_email: "", contact_phone: "", address: "",
  primary_color: "#0F2A4A", accent_color: "#C9A66B", logo_url: "", hero_image_url: "",
};

function TenantsPanel() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<TenantRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [isSuper, setIsSuper] = useState<boolean | null>(null);

  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  useEffect(() => {
    let cancelled = false;
    if (!user) { setIsSuper(null); return; }
    (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.rpc("is_super_admin", { _user_id: user.id });
      if (cancelled) return;
      if (data === true) setIsSuper(true);
      else { setIsSuper(false); navigate({ to: "/dashboard", replace: true }); }
    })();
    return () => { cancelled = true; };
  }, [user, navigate]);

  const fnList = useServerFn(listTenants);
  const fnCreate = useServerFn(createTenant);
  const fnUpdate = useServerFn(updateTenant);
  const fnToggle = useServerFn(setTenantActive);
  const fnArchive = useServerFn(setTenantArchived);

  const { data: tenants = [], isLoading, isError, error } = useQuery({
    queryKey: ["super-tenants"], queryFn: () => fnList(), enabled: !!user && isSuper === true, retry: false,
  });

  const create = useMutation({
    mutationFn: (d: any) => fnCreate({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["super-tenants"] }); setCreating(false); toast.success("Inquilino creado"); },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  const update = useMutation({
    mutationFn: (d: any) => fnUpdate({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["super-tenants"] }); setEditing(null); toast.success("Inquilino actualizado"); },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  const toggle = useMutation({
    mutationFn: (v: any) => fnToggle({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["super-tenants"] }),
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  const archive = useMutation({
    mutationFn: (v: { id: string; archived: boolean }) => fnArchive({ data: v }),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["super-tenants"] });
      toast.success(v.archived ? "Inquilino archivado" : "Inquilino restaurado");
    },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = tenants as TenantRow[];
    if (statusFilter !== "all") {
      list = list.filter((t) => {
        if (statusFilter === "archived") return !!t.archived_at;
        if (statusFilter === "active") return !t.archived_at && t.is_active;
        if (statusFilter === "suspended") return !t.archived_at && !t.is_active;
        return true;
      });
    }
    if (!term) return list;
    return list.filter((t) =>
      t.name.toLowerCase().includes(term) || t.slug.toLowerCase().includes(term) || (t.contact_email ?? "").toLowerCase().includes(term)
    );
  }, [tenants, q, statusFilter]);

  if (isError) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md text-center">
          <Building2 className="mx-auto h-10 w-10 text-muted-foreground" />
          <h1 className="mt-3 font-display text-2xl">Acceso restringido</h1>
          <p className="mt-2 text-sm text-muted-foreground">{(error as any)?.message ?? "Solo super administradores."}</p>
          <Link to="/dashboard" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">Volver al panel</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={async () => {
              const { supabase } = await import("@/integrations/supabase/client");
              await qc.cancelQueries();
              qc.clear();
              await supabase.auth.signOut();
              navigate({ to: "/auth", replace: true });
            }}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Cerrar sesión
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-semibold">Inquilinos</div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Super Admin</div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl">Gestión de inquilinos</h1>
            <p className="text-sm text-muted-foreground">Crea, edita, activa o desactiva colegios del sistema.</p>
          </div>
          <div className="flex gap-2">
            <Link to="/admin/superadmin" className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted">
              Vista global
            </Link>
            <button onClick={() => setCreating(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <Plus className="h-4 w-4" /> Nuevo inquilino
            </button>
          </div>

        </div>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative max-w-sm flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por nombre, slug o email"
              className="w-full rounded-md border border-border bg-card pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <div className="inline-flex rounded-md border border-border bg-card p-0.5 text-xs">
            {([
              { k: "all", label: "Todos" },
              { k: "active", label: "Activos" },
              { k: "suspended", label: "Suspendidos" },
              { k: "archived", label: "Archivados" },
            ] as const).map((opt) => (
              <button
                key={opt.k}
                onClick={() => setStatusFilter(opt.k)}
                className={`rounded px-3 py-1.5 font-medium transition-colors ${statusFilter === opt.k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="text-sm text-muted-foreground">Cargando…</div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Inquilino</th>
                  <th className="px-4 py-3 font-medium">Contacto</th>
                  <th className="px-4 py-3 font-medium text-center">Usuarios</th>
                  <th className="px-4 py-3 font-medium text-center">Clases</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                  <th className="px-4 py-3 font-medium text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Sin resultados.</td></tr>
                )}
                {filtered.map((t) => {
                  const isArchived = !!t.archived_at;
                  return (
                  <tr key={t.id} className={`border-t border-border ${isArchived ? "opacity-60" : ""}`}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{t.name}</div>
                      <div className="text-xs text-muted-foreground">/{t.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <div>{t.contact_email ?? "—"}</div>
                      <div className="text-xs">{t.contact_phone ?? ""}</div>
                    </td>
                    <td className="px-4 py-3 text-center"><span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-muted-foreground" />{t._users}</span></td>
                    <td className="px-4 py-3 text-center"><span className="inline-flex items-center gap-1"><GraduationCap className="h-3.5 w-3.5 text-muted-foreground" />{t._classes}</span></td>
                    <td className="px-4 py-3">
                      {isArchived ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700"><Archive className="h-3 w-3" />Archivado</span>
                      ) : t.is_active ? (
                        <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">Activo</span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">Suspendido</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {!isArchived && (
                          <button
                            onClick={() => toggle.mutate({ id: t.id, is_active: !t.is_active })}
                            title={t.is_active ? "Suspender" : "Reactivar"}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border hover:bg-muted"
                          >
                            {t.is_active ? <PowerOff className="h-4 w-4 text-amber-600" /> : <Power className="h-4 w-4 text-emerald-600" />}
                          </button>
                        )}
                        <button
                          onClick={() => {
                            const next = !isArchived;
                            const msg = next
                              ? `¿Archivar "${t.name}"? Quedará oculto del listado público y suspendido.`
                              : `¿Restaurar "${t.name}" desde el archivo?`;
                            if (window.confirm(msg)) archive.mutate({ id: t.id, archived: next });
                          }}
                          title={isArchived ? "Restaurar" : "Archivar"}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border hover:bg-muted"
                        >
                          {isArchived ? <ArchiveRestore className="h-4 w-4 text-emerald-600" /> : <Archive className="h-4 w-4 text-slate-600" />}
                        </button>
                        <button
                          onClick={() => setEditing(t)}
                          title="Editar"
                          disabled={isArchived}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <Link
                          to="/admin/landing"
                          search={{ tenantId: t.id }}
                          title="Personalizar landing"
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-md border border-border hover:bg-muted ${isArchived ? "pointer-events-none opacity-40" : ""}`}
                        >
                          <ImageIcon className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {creating && (
        <TenantDialog
          title="Nuevo inquilino"
          initial={empty}
          onClose={() => setCreating(false)}
          onSubmit={(d) => create.mutate(d)}
          busy={create.isPending}
        />
      )}
      {editing && (
        <TenantDialog
          title={`Editar · ${editing.name}`}
          initial={{
            name: editing.name, slug: editing.slug,
            tagline: editing.tagline ?? "", contact_email: editing.contact_email ?? "",
            contact_phone: editing.contact_phone ?? "", address: editing.address ?? "",
            primary_color: editing.primary_color ?? "#0F2A4A", accent_color: editing.accent_color ?? "#C9A66B",
            logo_url: editing.logo_url ?? "", hero_image_url: editing.hero_image_url ?? "",
          }}
          slugLocked
          tenantId={editing.id}
          onUploaded={() => qc.invalidateQueries({ queryKey: ["super-tenants"] })}
          onClose={() => setEditing(null)}
          onSubmit={(d) => update.mutate({ id: editing.id, ...d })}
          busy={update.isPending}
        />
      )}
    </div>
  );
}

function TenantDialog({ title, initial, onClose, onSubmit, busy, slugLocked, tenantId, onUploaded }: {
  title: string;
  initial: typeof empty;
  onClose: () => void;
  onSubmit: (d: typeof empty) => void;
  busy?: boolean;
  slugLocked?: boolean;
  tenantId?: string;
  onUploaded?: (kind: "logo" | "hero", url: string) => void;
}) {
  const [form, setForm] = useState(initial);
  const set = (k: keyof typeof empty, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-card shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <div className="font-display text-lg">{title}</div>
          <button onClick={onClose} className="rounded-md p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        <form
          className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2"
          onSubmit={(e) => { e.preventDefault(); onSubmit(form); }}
        >
          <Field label="Nombre *">
            <input required value={form.name} onChange={(e) => set("name", e.target.value)} className="input" />
          </Field>
          <Field label="Slug * (a-z, 0-9, -)">
            <input required value={form.slug} disabled={slugLocked} onChange={(e) => set("slug", e.target.value.toLowerCase())} className="input disabled:bg-muted" />
          </Field>
          <Field label="Tagline" className="sm:col-span-2">
            <input value={form.tagline} onChange={(e) => set("tagline", e.target.value)} className="input" />
          </Field>
          <Field label="Email de contacto">
            <input type="email" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} className="input" />
          </Field>
          <Field label="Teléfono">
            <input value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} className="input" />
          </Field>
          <Field label="Dirección" className="sm:col-span-2">
            <input value={form.address} onChange={(e) => set("address", e.target.value)} className="input" />
          </Field>
          <Field label="Color primario">
            <div className="flex items-center gap-2">
              <input type="color" value={form.primary_color} onChange={(e) => set("primary_color", e.target.value)} className="h-9 w-12 rounded border border-border" />
              <input value={form.primary_color} onChange={(e) => set("primary_color", e.target.value)} className="input" />
            </div>
          </Field>
          <Field label="Color de acento">
            <div className="flex items-center gap-2">
              <input type="color" value={form.accent_color} onChange={(e) => set("accent_color", e.target.value)} className="h-9 w-12 rounded border border-border" />
              <input value={form.accent_color} onChange={(e) => set("accent_color", e.target.value)} className="input" />
            </div>
          </Field>

          <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
            <AssetUploader
              kind="logo" label="Logo"
              hint="PNG, JPG, WEBP o SVG · máx. 1 MB"
              currentUrl={form.logo_url}
              tenantId={tenantId}
              onUrl={(u) => { set("logo_url", u); onUploaded?.("logo", u); }}
              previewClass="h-16 w-16 object-contain bg-muted/40"
            />
            <AssetUploader
              kind="hero" label="Imagen hero"
              hint="PNG, JPG o WEBP · máx. 3 MB"
              currentUrl={form.hero_image_url}
              tenantId={tenantId}
              onUrl={(u) => { set("hero_image_url", u); onUploaded?.("hero", u); }}
              previewClass="h-16 w-full object-cover bg-muted/40"
            />
          </div>

          <Field label="URL del logo (opcional, se llena con la carga)" className="sm:col-span-2">
            <input value={form.logo_url} onChange={(e) => set("logo_url", e.target.value)} className="input" placeholder="https://..." />
          </Field>
          <Field label="URL imagen hero (opcional, se llena con la carga)" className="sm:col-span-2">
            <input value={form.hero_image_url} onChange={(e) => set("hero_image_url", e.target.value)} className="input" placeholder="https://..." />
          </Field>

          <div className="sm:col-span-2 mt-2 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-md border border-border px-3.5 py-2 text-sm hover:bg-muted">Cancelar</button>
            <button type="submit" disabled={busy} className="rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
              {busy ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </form>
      </div>
      <style>{`.input{width:100%;border:1px solid hsl(var(--border));background:hsl(var(--card));border-radius:6px;padding:8px 10px;font-size:14px}`}</style>
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <div className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      {children}
    </label>
  );
}

const LIMITS = {
  logo: { max: 1 * 1024 * 1024, types: ["image/png", "image/jpeg", "image/webp", "image/svg+xml"], accept: ".png,.jpg,.jpeg,.webp,.svg" },
  hero: { max: 3 * 1024 * 1024, types: ["image/png", "image/jpeg", "image/webp"], accept: ".png,.jpg,.jpeg,.webp" },
};

function AssetUploader({ kind, label, hint, currentUrl, tenantId, onUrl, previewClass }: {
  kind: "logo" | "hero";
  label: string;
  hint: string;
  currentUrl: string;
  tenantId?: string;
  onUrl: (url: string) => void;
  previewClass: string;
}) {
  const fnUpload = useServerFn(uploadTenantAsset);
  const [busy, setBusy] = useState(false);
  const limits = LIMITS[kind];

  const handle = async (file: File) => {
    if (!tenantId) {
      toast.error("Guarda el inquilino primero, luego carga la imagen.");
      return;
    }
    if (!limits.types.includes(file.type)) {
      toast.error(`Formato no permitido. Usa: ${limits.accept}`);
      return;
    }
    if (file.size > limits.max) {
      toast.error(`Excede el máximo de ${Math.round(limits.max / 1024 / 1024)} MB`);
      return;
    }
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      // base64 encode in chunks (avoid call stack issues on large files)
      let bin = "";
      const bytes = new Uint8Array(buf);
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
      }
      const b64 = btoa(bin);
      const res = await fnUpload({
        data: {
          tenant_id: tenantId, kind, filename: file.name,
          content_type: file.type, data_base64: b64,
        },
      });
      onUrl(res.url);
      toast.success(`${label} cargado`);
    } catch (e: any) {
      toast.error(e?.message ?? "Error al cargar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-md border border-border p-3">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
          <div className="text-[11px] text-muted-foreground">{hint}</div>
        </div>
        <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-muted ${busy ? "opacity-60 pointer-events-none" : ""}`}>
          <Upload className="h-3.5 w-3.5" /> {busy ? "Subiendo…" : "Subir"}
          <input
            type="file" className="hidden" accept={limits.accept}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handle(f); e.target.value = ""; }}
          />
        </label>
      </div>
      {currentUrl ? (
        <img src={currentUrl} alt={label} className={`rounded ${previewClass}`} />
      ) : (
        <div className={`flex items-center justify-center rounded text-muted-foreground ${previewClass}`}>
          <ImageIcon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}
