import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { listTenants } from "@/lib/superadmin.functions";
import {
  getGlobalMetrics, listAuditLogs,
  listLandingTemplates, saveLandingTemplate, applyLandingTemplate,
} from "@/lib/superadmin-extras.functions";
import {
  ArrowLeft, Activity, Building2, Users, GraduationCap, Wallet, Receipt,
  ScrollText, Palette, CheckCircle2, Plus, X, Sparkles,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin_/superadmin")({
  head: () => ({ meta: [{ title: "Super Admin — Class Center" }] }),
  component: SuperAdminOverview,
});

type Tab = "metricas" | "auditoria" | "plantillas";

function SuperAdminOverview() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("metricas");
  const [isSuper, setIsSuper] = useState<boolean | null>(null);

  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data } = await supabase.rpc("is_super_admin", { _user_id: user.id });
      if (cancelled) return;
      if (data === true) setIsSuper(true);
      else { setIsSuper(false); navigate({ to: "/dashboard", replace: true }); }
    })();
    return () => { cancelled = true; };
  }, [user, navigate]);

  if (loading || isSuper !== true) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Cargando…</div>;
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/admin/inquilinos" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Inquilinos
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-semibold">Super Admin</div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Vista global</div>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex gap-1 border-b border-border">
          {([
            ["metricas", "Métricas globales", Activity],
            ["auditoria", "Auditoría", ScrollText],
            ["plantillas", "Plantillas de landing", Palette],
          ] as [Tab, string, any][]).map(([k, label, Icon]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {tab === "metricas" && <MetricsPanel />}
          {tab === "auditoria" && <AuditPanel />}
          {tab === "plantillas" && <TemplatesPanel />}
        </div>
      </main>
    </div>
  );
}

// ============ METRICS ============
function MetricsPanel() {
  const fn = useServerFn(getGlobalMetrics);
  const { data, isLoading, isError, error } = useQuery({ queryKey: ["sa-metrics"], queryFn: () => fn(), retry: false });
  if (isLoading) return <div className="text-sm text-muted-foreground">Cargando métricas…</div>;
  if (isError) return <div className="text-sm text-rose-600">{(error as any)?.message ?? "Error"}</div>;
  if (!data) return null;

  const stats = [
    { icon: Building2, label: "Colegios", value: data.tenants.total, sub: `${data.tenants.active} activos · ${data.tenants.inactive} inactivos` },
    { icon: Sparkles, label: "Nuevos (30d)", value: data.tenants.new30, sub: "colegios" },
    { icon: Users, label: "Usuarios", value: data.users.total, sub: "perfiles totales" },
    { icon: GraduationCap, label: "Clases", value: data.classes, sub: "abiertas" },
    { icon: Wallet, label: "Facturado", value: fmtMoney(data.finance.totalBilled), sub: `${data.finance.pendingInvoices} pendientes` },
    { icon: Receipt, label: "Cobrado", value: fmtMoney(data.finance.totalCollected), sub: "pagos registrados" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
              <s.icon className="h-3.5 w-3.5" /> {s.label}
            </div>
            <div className="mt-1 font-display text-2xl">{s.value}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">{s.sub}</div>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="font-display text-lg">Usuarios por rol</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Object.entries(data.users.rolesByKind).length === 0 && (
            <div className="text-sm text-muted-foreground">Sin asignaciones aún.</div>
          )}
          {Object.entries(data.users.rolesByKind).map(([role, count]) => (
            <div key={role} className="rounded-md border border-border bg-muted/40 p-3">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{role.replace("_", " ")}</div>
              <div className="font-display text-xl">{count as number}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <MiniStat label="Solicitudes de contacto" value={data.contactRequests} />
        <MiniStat label="Noticias publicadas" value={data.news} />
        <MiniStat label="Bitácoras de bienestar" value={data.wellbeingLogs} />
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-2xl">{value}</div>
    </div>
  );
}

function fmtMoney(n: number) {
  return new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP", maximumFractionDigits: 0 }).format(n);
}

// ============ AUDIT ============
function AuditPanel() {
  const fn = useServerFn(listAuditLogs);
  const { data = [], isLoading } = useQuery({ queryKey: ["sa-audit"], queryFn: () => fn({ data: { limit: 100 } }) });
  if (isLoading) return <div className="text-sm text-muted-foreground">Cargando…</div>;
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Cuándo</th>
            <th className="px-4 py-3 font-medium">Actor</th>
            <th className="px-4 py-3 font-medium">Acción</th>
            <th className="px-4 py-3 font-medium">Inquilino</th>
            <th className="px-4 py-3 font-medium">Detalles</th>
          </tr>
        </thead>
        <tbody>
          {data.length === 0 && (
            <tr><td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">Sin registros aún.</td></tr>
          )}
          {(data as any[]).map((l) => (
            <tr key={l.id} className="border-t border-border align-top">
              <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                {new Date(l.created_at).toLocaleString("es-DO")}
              </td>
              <td className="px-4 py-3">{l.actor_email ?? "—"}</td>
              <td className="px-4 py-3">
                <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  {l.action}
                </span>
                {l.entity && <div className="mt-1 text-xs text-muted-foreground">{l.entity}{l.entity_id ? ` · ${l.entity_id.slice(0, 8)}` : ""}</div>}
              </td>
              <td className="px-4 py-3 text-muted-foreground">{l.tenant_name ?? "—"}</td>
              <td className="px-4 py-3">
                <pre className="max-w-md overflow-x-auto text-[11px] text-muted-foreground">{JSON.stringify(l.metadata, null, 0)}</pre>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ============ TEMPLATES ============
function TemplatesPanel() {
  const qc = useQueryClient();
  const fnList = useServerFn(listLandingTemplates);
  const fnTenants = useServerFn(listTenants);
  const fnSave = useServerFn(saveLandingTemplate);
  const fnApply = useServerFn(applyLandingTemplate);

  const [editing, setEditing] = useState<any | null>(null);
  const [creating, setCreating] = useState(false);
  const [applyFor, setApplyFor] = useState<{ tplId: string; tplName: string } | null>(null);

  const { data: templates = [], isLoading } = useQuery({ queryKey: ["sa-templates"], queryFn: () => fnList() });
  const { data: tenants = [] } = useQuery({ queryKey: ["super-tenants"], queryFn: () => fnTenants() });

  const save = useMutation({
    mutationFn: (d: any) => fnSave({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["sa-templates"] }); setEditing(null); setCreating(false); toast.success("Plantilla guardada"); },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  const apply = useMutation({
    mutationFn: (d: any) => fnApply({ data: d }),
    onSuccess: () => { setApplyFor(null); toast.success("Plantilla aplicada"); },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={() => setCreating(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" /> Nueva plantilla
        </button>
      </div>
      {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(templates as any[]).map((t) => (
            <article key={t.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg">{t.name}</h3>
                  {!t.is_active && <span className="mt-1 inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase">Inactiva</span>}
                </div>
                <div className="flex gap-1">
                  <span className="inline-block h-5 w-5 rounded-full border border-border" style={{ background: t.primary_color ?? "#ccc" }} />
                  <span className="inline-block h-5 w-5 rounded-full border border-border" style={{ background: t.accent_color ?? "#ccc" }} />
                </div>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{t.description ?? "Sin descripción."}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(t.layout?.sections ?? []).map((s: string) => (
                  <span key={s} className="rounded-md bg-muted px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">{s}</span>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <button onClick={() => setApplyFor({ tplId: t.id, tplName: t.name })} className="flex-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90">
                  Aplicar a colegio
                </button>
                <button onClick={() => setEditing(t)} className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted">Editar</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {(creating || editing) && (
        <TemplateDialog
          initial={editing ?? { name: "", description: "", primary_color: "#0F2A4A", accent_color: "#C9A66B", sections: "hero,offerings,gallery,cta", hero_style: "split", is_active: true }}
          onClose={() => { setEditing(null); setCreating(false); }}
          busy={save.isPending}
          onSubmit={(d: any) => save.mutate(editing ? { id: editing.id, ...d } : d)}
        />
      )}

      {applyFor && (
        <ApplyDialog
          templateName={applyFor.tplName}
          tenants={tenants as any[]}
          onClose={() => setApplyFor(null)}
          busy={apply.isPending}
          onSubmit={(tenantId: string) => apply.mutate({ tenant_id: tenantId, template_id: applyFor.tplId })}
        />
      )}
    </div>
  );
}

function TemplateDialog({ initial, onClose, onSubmit, busy }: any) {
  const [f, setF] = useState({
    name: initial.name ?? "",
    description: initial.description ?? "",
    primary_color: initial.primary_color ?? "#0F2A4A",
    accent_color: initial.accent_color ?? "#C9A66B",
    sections: Array.isArray(initial.layout?.sections) ? initial.layout.sections.join(",") : (initial.sections ?? "hero,offerings,cta"),
    hero_style: initial.layout?.hero_style ?? initial.hero_style ?? "split",
    is_active: initial.is_active ?? true,
  });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            name: f.name, description: f.description || null,
            primary_color: f.primary_color, accent_color: f.accent_color,
            is_active: f.is_active,
            layout: {
              sections: f.sections.split(",").map((s: string) => s.trim()).filter(Boolean),
              hero_style: f.hero_style,
            },
          });
        }}
        className="w-full max-w-lg rounded-lg bg-card p-5 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg">Plantilla de landing</h2>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-4 space-y-3">
          <Field label="Nombre"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="i" /></Field>
          <Field label="Descripción"><textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className="i" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Color primario">
              <div className="flex gap-2"><input type="color" value={f.primary_color} onChange={(e) => setF({ ...f, primary_color: e.target.value })} className="h-9 w-12 rounded border border-border" /><input value={f.primary_color} onChange={(e) => setF({ ...f, primary_color: e.target.value })} className="i" /></div>
            </Field>
            <Field label="Color acento">
              <div className="flex gap-2"><input type="color" value={f.accent_color} onChange={(e) => setF({ ...f, accent_color: e.target.value })} className="h-9 w-12 rounded border border-border" /><input value={f.accent_color} onChange={(e) => setF({ ...f, accent_color: e.target.value })} className="i" /></div>
            </Field>
          </div>
          <Field label="Secciones (coma)"><input value={f.sections} onChange={(e) => setF({ ...f, sections: e.target.value })} className="i" placeholder="hero,news,offerings,cta" /></Field>
          <Field label="Estilo de hero">
            <select value={f.hero_style} onChange={(e) => setF({ ...f, hero_style: e.target.value })} className="i">
              <option value="split">Dividido</option>
              <option value="centered">Centrado</option>
              <option value="image-full">Imagen completa</option>
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} />
            Activa (disponible para aplicar)
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
          <button disabled={busy} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">{busy ? "Guardando…" : "Guardar"}</button>
        </div>
        <style>{`.i{width:100%;border:1px solid hsl(var(--border));background:hsl(var(--card));border-radius:6px;padding:8px 10px;font-size:14px}`}</style>
      </form>
    </div>
  );
}

function ApplyDialog({ templateName, tenants, onClose, onSubmit, busy }: any) {
  const [id, setId] = useState<string>("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); if (id) onSubmit(id); }}
        className="w-full max-w-md rounded-lg bg-card p-5 shadow-xl"
      >
        <h2 className="font-display text-lg">Aplicar “{templateName}”</h2>
        <p className="mt-1 text-sm text-muted-foreground">Sobrescribe colores y orden de secciones de la landing del colegio elegido.</p>
        <select value={id} onChange={(e) => setId(e.target.value)} className="mt-4 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" required>
          <option value="">Selecciona colegio…</option>
          {(tenants as any[]).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
          <button disabled={busy || !id} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            <CheckCircle2 className="h-4 w-4" /> {busy ? "Aplicando…" : "Aplicar"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      {children}
    </label>
  );
}
