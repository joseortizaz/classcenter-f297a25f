import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import {
  listLandingData, upsertLandingLayout,
  upsertGalleryItem, deleteGalleryItem,
  upsertEvent, deleteEvent,
  upsertTestimonial, deleteTestimonial,
} from "@/lib/landing.functions";
import {
  DEFAULT_SECTIONS_ORDER, DEFAULT_SECTIONS_VISIBLE, type LayoutSectionKey,
} from "@/lib/tenant-context";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2, Save } from "lucide-react";
import { ImageUpload } from "@/components/landing/image-upload";
import { toast } from "sonner";

type Search = { tenantId?: string };

export const Route = createFileRoute("/admin_/landing")({
  head: () => ({ meta: [{ title: "Landing — Admin" }] }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    tenantId: typeof s.tenantId === "string" ? s.tenantId : undefined,
  }),
  component: AdminLanding,
});

type Tab = "layout" | "galeria" | "eventos" | "testimonios";

const SECTION_LABELS: Record<LayoutSectionKey, string> = {
  hero: "Hero (encabezado)",
  propuesta: "Propuesta / Misión",
  avisos: "Avisos vigentes (panel lateral del hero)",
  galeria: "Galería de fotos",
  eventos: "Próximos eventos",
  noticias: "Noticias recientes",
  testimonios: "Testimonios",
  cta: "Llamado a la acción (CTA)",
};

function AdminLanding() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { tenantId } = useSearch({ from: "/admin_/landing" });
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const [tab, setTab] = useState<Tab>("layout");

  const fnList = useServerFn(listLandingData);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin-landing", tenantId ?? "self"],
    queryFn: () => fnList({ data: tenantId ? { tenantId } : {} }),
    enabled: !!user,
    retry: false,
  });

  if (isError) {
    return (
      <AppShell title="Landing" back="/admin">
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-sm text-destructive">
          {(error as any)?.message ?? "No autorizado"}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Personalizar landing" subtitle="Diseño y contenido de la página pública del colegio." back="/admin">
      <div className="mb-6 flex flex-wrap gap-2 border-b border-border">
        {([
          ["layout", "Diseño y secciones"],
          ["galeria", "Galería"],
          ["eventos", "Eventos"],
          ["testimonios", "Testimonios"],
        ] as [Tab, string][]).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {label}
          </button>
        ))}
      </div>

      {isLoading || !data ? (
        <div className="text-sm text-muted-foreground">Cargando…</div>
      ) : (
        <>
          {tab === "layout" && <LayoutPanel data={data} tenantId={tenantId} />}
          {tab === "galeria" && <GalleryPanel data={data} tenantId={tenantId} />}
          {tab === "eventos" && <EventsPanel data={data} tenantId={tenantId} />}
          {tab === "testimonios" && <TestimonialsPanel data={data} tenantId={tenantId} />}
        </>
      )}
    </AppShell>
  );
}

// ============ LAYOUT ============
function LayoutPanel({ data, tenantId }: { data: any; tenantId?: string }) {
  const qc = useQueryClient();
  const fn = useServerFn(upsertLandingLayout);

  const initial = data.layout ?? {
    sections_order: DEFAULT_SECTIONS_ORDER,
    sections_visible: DEFAULT_SECTIONS_VISIBLE,
    hero_variant: "gradient",
    cta_title: null, cta_body: null, cta_button_label: null, cta_button_url: null,
  };
  const [order, setOrder] = useState<LayoutSectionKey[]>(initial.sections_order);
  const [visible, setVisible] = useState<Record<string, boolean>>({ ...DEFAULT_SECTIONS_VISIBLE, ...initial.sections_visible });
  const [hero, setHero] = useState<"gradient" | "image" | "solid">(initial.hero_variant);
  const [cta, setCta] = useState({
    cta_title: initial.cta_title ?? "",
    cta_body: initial.cta_body ?? "",
    cta_button_label: initial.cta_button_label ?? "",
    cta_button_url: initial.cta_button_url ?? "",
  });

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...order];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    setOrder(next);
  };

  const mut = useMutation({
    mutationFn: () => fn({ data: {
      tenantId,
      sections_order: order,
      sections_visible: visible,
      hero_variant: hero,
      cta_title: cta.cta_title || null,
      cta_body: cta.cta_body || null,
      cta_button_label: cta.cta_button_label || null,
      cta_button_url: cta.cta_button_url || null,
    } as any }),
    onSuccess: () => { toast.success("Diseño guardado"); qc.invalidateQueries({ queryKey: ["admin-landing"] }); qc.invalidateQueries({ queryKey: ["tenant"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,360px]">
      <div className="space-y-6">
        <section className="rounded-lg border border-border bg-card p-5">
          <h3 className="font-display text-base">Orden y visibilidad de secciones</h3>
          <p className="mt-1 text-xs text-muted-foreground">Reordena con las flechas. Oculta secciones con el ojo.</p>
          <ul className="mt-4 space-y-2">
            {order.map((key, idx) => (
              <li key={key} className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2">
                <div className="flex flex-col">
                  <button onClick={() => move(idx, -1)} disabled={idx === 0} className="text-muted-foreground hover:text-foreground disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button onClick={() => move(idx, 1)} disabled={idx === order.length - 1} className="text-muted-foreground hover:text-foreground disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                </div>
                <div className="flex-1 text-sm">{SECTION_LABELS[key] ?? key}</div>
                <button onClick={() => setVisible({ ...visible, [key]: !visible[key] })} className={`rounded p-1.5 ${visible[key] ? "text-foreground" : "text-muted-foreground"}`}>
                  {visible[key] ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-lg border border-border bg-card p-5">
          <h3 className="font-display text-base">Variante del hero</h3>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {(["gradient", "image", "solid"] as const).map((v) => (
              <button key={v} onClick={() => setHero(v)} className={`rounded-md border px-3 py-3 text-sm capitalize ${hero === v ? "border-primary bg-primary/5" : "border-border"}`}>
                {v === "gradient" ? "Degradado" : v === "image" ? "Imagen" : "Sólido"}
              </button>
            ))}
          </div>
          {hero === "image" && (
            <p className="mt-2 text-xs text-muted-foreground">Usa la imagen del campo "Hero image URL" del colegio.</p>
          )}
        </section>

        <section className="rounded-lg border border-border bg-card p-5">
          <h3 className="font-display text-base">Llamado a la acción (CTA)</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Título" value={cta.cta_title} onChange={(v) => setCta({ ...cta, cta_title: v })} />
            <Field label="Texto del botón" value={cta.cta_button_label} onChange={(v) => setCta({ ...cta, cta_button_label: v })} />
            <Field label="Cuerpo" value={cta.cta_body} onChange={(v) => setCta({ ...cta, cta_body: v })} textarea className="sm:col-span-2" />
            <Field label="URL del botón" value={cta.cta_button_url} onChange={(v) => setCta({ ...cta, cta_button_url: v })} className="sm:col-span-2" placeholder="/admisiones" />
          </div>
        </section>

        <button onClick={() => mut.mutate()} disabled={mut.isPending} className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
          <Save className="h-4 w-4" /> {mut.isPending ? "Guardando…" : "Guardar diseño"}
        </button>
      </div>

      <aside className="rounded-lg border border-border bg-card p-5 text-sm">
        <h4 className="font-display text-base">Consejos</h4>
        <ul className="mt-3 space-y-2 text-muted-foreground">
          <li>• El hero siempre se muestra; ocultarlo no es recomendable.</li>
          <li>• Galería, eventos y testimonios solo aparecen si tienen contenido publicado.</li>
          <li>• Los avisos viven dentro del hero.</li>
          <li>• Tras guardar, recarga la portada para ver los cambios.</li>
        </ul>
      </aside>
    </div>
  );
}

// ============ GALLERY ============
function GalleryPanel({ data, tenantId }: { data: any; tenantId?: string }) {
  const qc = useQueryClient();
  const fnUp = useServerFn(upsertGalleryItem);
  const fnDel = useServerFn(deleteGalleryItem);
  const items = data.gallery ?? [];

  const blank = { id: undefined as string | undefined, title: "", caption: "", image_url: "", sort_order: items.length, is_published: true };
  const [form, setForm] = useState(blank);

  const mutUp = useMutation({
    mutationFn: () => fnUp({ data: { ...form, tenantId, sort_order: Number(form.sort_order) } as any }),
    onSuccess: () => { toast.success("Imagen guardada"); setForm(blank); qc.invalidateQueries({ queryKey: ["admin-landing"] }); qc.invalidateQueries({ queryKey: ["tenant"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const mutDel = useMutation({
    mutationFn: (id: string) => fnDel({ data: { id, tenantId } as any }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-landing"] }); qc.invalidateQueries({ queryKey: ["tenant"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,360px]">
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
        {items.length === 0 && <div className="col-span-full text-sm text-muted-foreground">Sin imágenes aún.</div>}
        {items.map((g: any) => (
          <article key={g.id} className="overflow-hidden rounded-lg border border-border bg-card">
            <img src={g.image_url} alt={g.title ?? ""} className="aspect-square w-full object-cover" />
            <div className="p-3">
              <div className="text-sm font-medium">{g.title ?? "Sin título"}</div>
              <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                <span>Orden: {g.sort_order}</span>
                <span>{g.is_published ? "Publicada" : "Oculta"}</span>
              </div>
              <div className="mt-2 flex gap-2">
                <button onClick={() => setForm({ id: g.id, title: g.title ?? "", caption: g.caption ?? "", image_url: g.image_url, sort_order: g.sort_order, is_published: g.is_published })}
                  className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">Editar</button>
                <button onClick={() => mutDel.mutate(g.id)} className="rounded-md border border-destructive/40 px-2 py-1 text-xs text-destructive hover:bg-destructive/10"><Trash2 className="h-3 w-3" /></button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <aside className="space-y-3 rounded-lg border border-border bg-card p-5">
        <h4 className="font-display text-base">{form.id ? "Editar imagen" : "Añadir imagen"}</h4>
        <ImageUpload label="Imagen *" value={form.image_url} onChange={(v) => setForm({ ...form, image_url: v })} tenantId={tenantId} kind="gallery" />
        <Field label="Título" value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
        <Field label="Descripción" value={form.caption} onChange={(v) => setForm({ ...form, caption: v })} textarea />
        <Field label="Orden" value={String(form.sort_order)} onChange={(v) => setForm({ ...form, sort_order: Number(v) || 0 })} type="number" />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
          Publicada
        </label>
        <div className="flex gap-2">
          <button onClick={() => mutUp.mutate()} disabled={!form.image_url || mutUp.isPending}
            className="flex-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            <Plus className="-mt-0.5 mr-1 inline h-3.5 w-3.5" /> {form.id ? "Actualizar" : "Añadir"}
          </button>
          {form.id && <button onClick={() => setForm(blank)} className="rounded-md border border-border px-3 py-2 text-sm">Cancelar</button>}
        </div>
        <p className="text-xs text-muted-foreground">Sube una imagen (máx. 6 MB) o pega una URL pública.</p>
      </aside>
    </div>
  );
}

// ============ EVENTS ============
function EventsPanel({ data, tenantId }: { data: any; tenantId?: string }) {
  const qc = useQueryClient();
  const fnUp = useServerFn(upsertEvent);
  const fnDel = useServerFn(deleteEvent);
  const items = data.events ?? [];

  const blank = { id: undefined as string | undefined, title: "", description: "", starts_at: "", ends_at: "", location: "", category: "", is_published: true };
  const [form, setForm] = useState(blank);

  const mutUp = useMutation({
    mutationFn: () => fnUp({ data: {
      ...form, tenantId,
      starts_at: new Date(form.starts_at).toISOString(),
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
      description: form.description || null,
      location: form.location || null,
      category: form.category || null,
    } as any }),
    onSuccess: () => { toast.success("Evento guardado"); setForm(blank); qc.invalidateQueries({ queryKey: ["admin-landing"] }); qc.invalidateQueries({ queryKey: ["tenant"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const mutDel = useMutation({
    mutationFn: (id: string) => fnDel({ data: { id, tenantId } as any }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-landing"] }); qc.invalidateQueries({ queryKey: ["tenant"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,380px]">
      <div className="space-y-2">
        {items.length === 0 && <div className="text-sm text-muted-foreground">Sin eventos aún.</div>}
        {items.map((e: any) => (
          <article key={e.id} className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-4">
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">
                {new Date(e.starts_at).toLocaleString("es-DO")}
                {e.location && <> · {e.location}</>}
              </div>
              <div className="mt-0.5 font-medium">{e.title}</div>
              {e.description && <p className="mt-1 text-sm text-muted-foreground">{e.description}</p>}
              <div className="mt-1 text-xs text-muted-foreground">{e.is_published ? "Publicado" : "Oculto"}{e.category ? ` · ${e.category}` : ""}</div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setForm({
                id: e.id, title: e.title, description: e.description ?? "",
                starts_at: new Date(e.starts_at).toISOString().slice(0, 16),
                ends_at: e.ends_at ? new Date(e.ends_at).toISOString().slice(0, 16) : "",
                location: e.location ?? "", category: e.category ?? "", is_published: e.is_published,
              })} className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">Editar</button>
              <button onClick={() => mutDel.mutate(e.id)} className="rounded-md border border-destructive/40 px-2 py-1 text-xs text-destructive hover:bg-destructive/10"><Trash2 className="h-3 w-3" /></button>
            </div>
          </article>
        ))}
      </div>

      <aside className="space-y-3 rounded-lg border border-border bg-card p-5">
        <h4 className="font-display text-base">{form.id ? "Editar evento" : "Añadir evento"}</h4>
        <Field label="Título *" value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
        <Field label="Inicio *" value={form.starts_at} onChange={(v) => setForm({ ...form, starts_at: v })} type="datetime-local" />
        <Field label="Fin" value={form.ends_at} onChange={(v) => setForm({ ...form, ends_at: v })} type="datetime-local" />
        <Field label="Lugar" value={form.location} onChange={(v) => setForm({ ...form, location: v })} />
        <Field label="Categoría" value={form.category} onChange={(v) => setForm({ ...form, category: v })} placeholder="Académico, Cultural…" />
        <Field label="Descripción" value={form.description} onChange={(v) => setForm({ ...form, description: v })} textarea />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
          Publicado
        </label>
        <div className="flex gap-2">
          <button onClick={() => mutUp.mutate()} disabled={!form.title || !form.starts_at || mutUp.isPending}
            className="flex-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            {form.id ? "Actualizar" : "Añadir"}
          </button>
          {form.id && <button onClick={() => setForm(blank)} className="rounded-md border border-border px-3 py-2 text-sm">Cancelar</button>}
        </div>
      </aside>
    </div>
  );
}

// ============ TESTIMONIALS ============
function TestimonialsPanel({ data, tenantId }: { data: any; tenantId?: string }) {
  const qc = useQueryClient();
  const fnUp = useServerFn(upsertTestimonial);
  const fnDel = useServerFn(deleteTestimonial);
  const items = data.testimonials ?? [];

  const blank = { id: undefined as string | undefined, author_name: "", author_role: "", quote: "", avatar_url: "", sort_order: items.length, is_published: true };
  const [form, setForm] = useState(blank);

  const mutUp = useMutation({
    mutationFn: () => fnUp({ data: {
      ...form, tenantId,
      author_role: form.author_role || null,
      avatar_url: form.avatar_url || null,
      sort_order: Number(form.sort_order),
    } as any }),
    onSuccess: () => { toast.success("Testimonio guardado"); setForm(blank); qc.invalidateQueries({ queryKey: ["admin-landing"] }); qc.invalidateQueries({ queryKey: ["tenant"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const mutDel = useMutation({
    mutationFn: (id: string) => fnDel({ data: { id, tenantId } as any }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-landing"] }); qc.invalidateQueries({ queryKey: ["tenant"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,360px]">
      <div className="space-y-2">
        {items.length === 0 && <div className="text-sm text-muted-foreground">Sin testimonios aún.</div>}
        {items.map((t: any) => (
          <article key={t.id} className="flex items-start gap-3 rounded-lg border border-border bg-card p-4">
            {t.avatar_url ? <img src={t.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" /> : <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">{t.author_name.charAt(0)}</div>}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">{t.author_name} {t.author_role && <span className="text-xs text-muted-foreground">· {t.author_role}</span>}</div>
              <p className="mt-1 text-sm text-muted-foreground">"{t.quote}"</p>
              <div className="mt-1 text-xs text-muted-foreground">Orden: {t.sort_order} · {t.is_published ? "Publicado" : "Oculto"}</div>
            </div>
            <div className="flex flex-col gap-2">
              <button onClick={() => setForm({ id: t.id, author_name: t.author_name, author_role: t.author_role ?? "", quote: t.quote, avatar_url: t.avatar_url ?? "", sort_order: t.sort_order, is_published: t.is_published })}
                className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">Editar</button>
              <button onClick={() => mutDel.mutate(t.id)} className="rounded-md border border-destructive/40 px-2 py-1 text-xs text-destructive hover:bg-destructive/10"><Trash2 className="h-3 w-3" /></button>
            </div>
          </article>
        ))}
      </div>

      <aside className="space-y-3 rounded-lg border border-border bg-card p-5">
        <h4 className="font-display text-base">{form.id ? "Editar testimonio" : "Añadir testimonio"}</h4>
        <Field label="Autor *" value={form.author_name} onChange={(v) => setForm({ ...form, author_name: v })} />
        <Field label="Rol" value={form.author_role} onChange={(v) => setForm({ ...form, author_role: v })} placeholder="Madre de familia, Egresado…" />
        <Field label="Cita *" value={form.quote} onChange={(v) => setForm({ ...form, quote: v })} textarea />
        <ImageUpload label="Avatar" value={form.avatar_url} onChange={(v) => setForm({ ...form, avatar_url: v })} tenantId={tenantId} kind="testimonial" />
        <Field label="Orden" value={String(form.sort_order)} onChange={(v) => setForm({ ...form, sort_order: Number(v) || 0 })} type="number" />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
          Publicado
        </label>
        <div className="flex gap-2">
          <button onClick={() => mutUp.mutate()} disabled={!form.author_name || !form.quote || mutUp.isPending}
            className="flex-1 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            {form.id ? "Actualizar" : "Añadir"}
          </button>
          {form.id && <button onClick={() => setForm(blank)} className="rounded-md border border-border px-3 py-2 text-sm">Cancelar</button>}
        </div>
      </aside>
    </div>
  );
}

// ============ Field ============
function Field({ label, value, onChange, textarea, type = "text", placeholder, className = "" }: {
  label: string; value: string; onChange: (v: string) => void;
  textarea?: boolean; type?: string; placeholder?: string; className?: string;
}) {
  return (
    <div className={className}>
      <label className="block text-xs font-medium text-muted-foreground">{label}</label>
      {textarea ? (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={3} placeholder={placeholder}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      ) : (
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
          className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      )}
    </div>
  );
}
