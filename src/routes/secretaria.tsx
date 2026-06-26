import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { useTenant } from "@/lib/tenant-context";
import {
  listRequests, createRequest, processRequest, deleteRequest,
  listDirectory, listAnnouncements, createAnnouncement, deleteAnnouncement,
  listEvents, upsertEvent, deleteEvent,
  generateCertificate, listStudents,
  listClassesForEnrollment, listParentsForLink, listStudentEnrollments,
  createStudent, createParent, enrollStudent, unenrollStudent, linkParent, unlinkParent,
} from "@/lib/secretary.functions";
import {
  ArrowLeft, ClipboardList, FileText, Megaphone, Calendar, Users,
  Plus, X, Check, Printer, Trash2, Download, GraduationCap, UserPlus, Link2,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/secretaria")({
  head: () => ({ meta: [{ title: "Secretaría Docente — Class Center" }] }),
  component: SecretariaPanel,
});

type Tab = "tramites" | "matricula" | "constancias" | "directorio" | "anuncios" | "eventos";

const STATUS_LABEL: Record<string, string> = {
  pending: "Pendiente", in_progress: "En proceso",
  completed: "Completada", rejected: "Rechazada",
};
const STATUS_COLOR: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  in_progress: "bg-sky-100 text-sky-700",
  completed: "bg-emerald-100 text-emerald-700",
  rejected: "bg-rose-100 text-rose-700",
};

function SecretariaPanel() {
  const { user, loading } = useAuth();
  const { tenant } = useTenant();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("tramites");

  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  if (loading || !user) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Cargando…</div>;
  }

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: "tramites", label: "Trámites", icon: ClipboardList },
    { id: "matricula", label: "Matrícula", icon: UserPlus },
    { id: "constancias", label: "Constancias", icon: FileText },
    { id: "directorio", label: "Directorio", icon: Users },
    { id: "anuncios", label: "Anuncios", icon: Megaphone },
    { id: "eventos", label: "Calendario", icon: Calendar },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Volver
          </Link>
          <div className="text-sm text-muted-foreground">{tenant?.name ?? "Class Center"}</div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Secretaría Docente</div>
        <h1 className="mt-2 font-display text-3xl font-semibold">Panel de Secretaría</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Trámites, constancias, directorio, anuncios y calendario académico.
        </p>

        <div className="mt-8 flex flex-wrap gap-2 border-b border-border">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm transition ${
                tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {tab === "tramites" && <TramitesTab />}
          {tab === "matricula" && <MatriculaTab />}
          {tab === "constancias" && <ConstanciasTab />}
          {tab === "directorio" && <DirectorioTab />}
          {tab === "anuncios" && <AnunciosTab />}
          {tab === "eventos" && <EventosTab />}
        </div>
      </main>
    </div>
  );
}

// ============================ TRÁMITES ============================
function TramitesTab() {
  const qc = useQueryClient();
  const fnList = useServerFn(listRequests);
  const fnStudents = useServerFn(listStudents);
  const fnCreate = useServerFn(createRequest);
  const fnProcess = useServerFn(processRequest);
  const fnDelete = useServerFn(deleteRequest);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<string>("all");

  const { data: rows, isLoading, isError, error } = useQuery({
    queryKey: ["sec-requests"], queryFn: () => fnList(), retry: false,
  });
  const { data: students } = useQuery({ queryKey: ["sec-students"], queryFn: () => fnStudents() });

  const create = useMutation({
    mutationFn: (v: any) => fnCreate({ data: v }),
    onSuccess: () => { toast.success("Solicitud creada"); setOpen(false); qc.invalidateQueries({ queryKey: ["sec-requests"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const process = useMutation({
    mutationFn: (v: any) => fnProcess({ data: v }),
    onSuccess: () => { toast.success("Actualizada"); qc.invalidateQueries({ queryKey: ["sec-requests"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: (v: any) => fnDelete({ data: v }),
    onSuccess: () => { toast.success("Eliminada"); qc.invalidateQueries({ queryKey: ["sec-requests"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  if (isError) return <ErrorBox message={(error as any)?.message} />;

  const list = (rows ?? []).filter((r: any) => filter === "all" || r.status === filter);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {["all", "pending", "in_progress", "completed", "rejected"].map((s) => (
            <button key={s} onClick={() => setFilter(s)}
              className={`rounded-full px-3 py-1 text-xs ${filter === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"}`}>
              {s === "all" ? "Todas" : STATUS_LABEL[s]}
            </button>
          ))}
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" /> Nueva solicitud
        </button>
      </div>

      {isLoading ? <p className="text-sm text-muted-foreground">Cargando…</p> : list.length === 0 ? (
        <EmptyState label="Sin solicitudes" hint="Crea una nueva solicitud para comenzar." />
      ) : (
        <div className="space-y-3">
          {list.map((r: any) => (
            <div key={r.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium">{r.request_type}</h3>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] ${STATUS_COLOR[r.status] ?? "bg-muted"}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Estudiante: <span className="text-foreground">{r.student_name}</span> · Solicita: {r.requester_name} · {new Date(r.created_at).toLocaleDateString()}
                  </p>
                  {r.details && <p className="mt-2 text-sm">{r.details}</p>}
                  {r.resolution_notes && <p className="mt-1 text-xs text-muted-foreground">Notas: {r.resolution_notes}</p>}
                </div>
                <button onClick={() => { if (confirm("¿Eliminar solicitud?")) del.mutate({ id: r.id }); }} className="text-muted-foreground hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <ProcessForm row={r} onSubmit={(v) => process.mutate({ id: r.id, ...v })} />
            </div>
          ))}
        </div>
      )}

      {open && (
        <Modal title="Nueva solicitud" onClose={() => setOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              create.mutate({
                student_id: String(fd.get("student_id")),
                request_type: String(fd.get("request_type")),
                details: String(fd.get("details") || ""),
              });
            }}
            className="space-y-3"
          >
            <Field label="Estudiante">
              <select name="student_id" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="">— Selecciona —</option>
                {(students ?? []).map((s: any) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </Field>
            <Field label="Tipo de trámite">
              <select name="request_type" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option>Constancia de estudios</option>
                <option>Constancia de notas</option>
                <option>Constancia de buena conducta</option>
                <option>Carta de transferencia</option>
                <option>Récord académico</option>
                <option>Otro</option>
              </select>
            </Field>
            <Field label="Detalles">
              <textarea name="details" rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Información adicional…" />
            </Field>
            <button className="w-full rounded-md bg-primary py-2 text-sm text-primary-foreground hover:bg-primary/90">Crear</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function ProcessForm({ row, onSubmit }: { row: any; onSubmit: (v: any) => void }) {
  const [status, setStatus] = useState(row.status);
  const [notes, setNotes] = useState(row.resolution_notes ?? "");
  const [url, setUrl] = useState(row.document_url ?? "");
  return (
    <div className="mt-3 grid gap-2 border-t border-border/60 pt-3 sm:grid-cols-[1fr_2fr_2fr_auto]">
      <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-xs">
        {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notas internas" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-xs" />
      <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="URL del documento (opcional)" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-xs" />
      <button
        onClick={() => onSubmit({ status, resolution_notes: notes, document_url: url })}
        className="inline-flex items-center justify-center gap-1 rounded-md bg-foreground px-3 py-2 text-xs text-background hover:opacity-90">
        <Check className="h-3.5 w-3.5" /> Guardar
      </button>
    </div>
  );
}

// ============================ CONSTANCIAS ============================
function ConstanciasTab() {
  const fnStudents = useServerFn(listStudents);
  const fnGen = useServerFn(generateCertificate);
  const { data: students } = useQuery({ queryKey: ["sec-students"], queryFn: () => fnStudents() });
  const [studentId, setStudentId] = useState("");
  const [kind, setKind] = useState<"estudios" | "conducta" | "notas">("estudios");
  const [doc, setDoc] = useState<any>(null);

  async function handleGenerate() {
    if (!studentId) { toast.error("Selecciona un estudiante"); return; }
    try { setDoc(await fnGen({ data: { student_id: studentId, kind } })); }
    catch (e: any) { toast.error(e.message); }
  }

  function printDoc() {
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w || !doc) return;
    w.document.write(`<html><head><title>${doc.title}</title>
      <style>
        body{font-family:Georgia,serif;padding:60px;max-width:780px;margin:auto;color:#222;line-height:1.6}
        h1{text-align:center;font-size:18px;letter-spacing:.2em;text-transform:uppercase}
        h2{text-align:center;font-size:22px;margin:.5em 0 2em}
        .meta{text-align:right;font-size:13px;color:#555}
        .body{font-size:15px;white-space:pre-wrap;text-align:justify;margin-top:2em}
        .sig{margin-top:5em;text-align:center}
        .sig .line{border-top:1px solid #444;width:280px;margin:0 auto;padding-top:.5em;font-size:13px}
      </style></head><body>
      <h1>${doc.header}</h1>
      <h2>${doc.title}</h2>
      <div class="meta">${doc.date}</div>
      <div class="body">${doc.body.replace(/</g, "&lt;")}</div>
      <div class="sig"><div class="line">${doc.signedBy}<br/><span style="font-size:11px;color:#666">Secretaría Académica</span></div></div>
      </body></html>`);
    w.document.close(); w.focus(); setTimeout(() => w.print(), 250);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="font-medium">Generar constancia</h3>
        <div className="mt-3 space-y-3">
          <Field label="Estudiante">
            <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="">— Selecciona —</option>
              {(students ?? []).map((s: any) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select>
          </Field>
          <Field label="Tipo">
            <select value={kind} onChange={(e) => setKind(e.target.value as any)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="estudios">Constancia de estudios</option>
              <option value="conducta">Constancia de buena conducta</option>
              <option value="notas">Constancia de calificaciones</option>
            </select>
          </Field>
          <button onClick={handleGenerate} className="w-full rounded-md bg-primary py-2 text-sm text-primary-foreground hover:bg-primary/90">
            Generar
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-6">
        {!doc ? (
          <EmptyState label="Vista previa" hint="Selecciona un estudiante y genera la constancia." />
        ) : (
          <div>
            <div className="flex items-center justify-between">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{doc.header}</div>
              <button onClick={printDoc} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted">
                <Printer className="h-3.5 w-3.5" /> Imprimir
              </button>
            </div>
            <h2 className="mt-3 font-display text-xl">{doc.title}</h2>
            <div className="mt-1 text-xs text-muted-foreground">{doc.date}</div>
            <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed">{doc.body}</p>
            <div className="mt-10 text-center text-xs">
              <div className="mx-auto w-64 border-t border-border pt-2">{doc.signedBy}</div>
              <div className="mt-1 text-muted-foreground">Secretaría Académica</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================ DIRECTORIO ============================
function DirectorioTab() {
  const fnList = useServerFn(listDirectory);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["sec-dir"], queryFn: () => fnList(), retry: false,
  });
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");

  const filtered = useMemo(() => {
    return (data ?? []).filter((p: any) => {
      const matchQ = !q || (p.full_name ?? "").toLowerCase().includes(q.toLowerCase());
      const matchR = role === "all" || p.roles.includes(role);
      return matchQ && matchR;
    });
  }, [data, q, role]);

  function exportCSV() {
    const lines = ["Nombre,Teléfono,Roles", ...filtered.map((p: any) =>
      `"${(p.full_name ?? "").replace(/"/g, '""')}","${p.phone ?? ""}","${p.roles.join("|")}"`)];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "directorio.csv"; a.click();
  }

  if (isError) return <ErrorBox message={(error as any)?.message} />;
  if (isLoading) return <p className="text-sm text-muted-foreground">Cargando…</p>;

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nombre…" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm max-w-xs" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm max-w-xs">
          <option value="all">Todos los roles</option>
          <option value="student">Estudiantes</option>
          <option value="teacher">Profesores</option>
          <option value="parent">Padres</option>
          <option value="admin">Administradores</option>
          <option value="psychologist">Psicólogos</option>
          <option value="secretary">Secretaría</option>
        </select>
        <button onClick={exportCSV} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
          <Download className="h-4 w-4" /> CSV
        </button>
        <div className="ml-auto self-center text-xs text-muted-foreground">{filtered.length} personas</div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr><th className="p-3 text-left">Nombre</th><th className="p-3 text-left">Teléfono</th><th className="p-3 text-left">Roles</th></tr>
          </thead>
          <tbody>
            {filtered.map((p: any) => (
              <tr key={p.id} className="border-t border-border">
                <td className="p-3">{p.full_name ?? "—"}</td>
                <td className="p-3 text-muted-foreground">{p.phone ?? "—"}</td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-1">
                    {p.roles.map((r: string) => (
                      <span key={r} className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{r}</span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ============================ ANUNCIOS ============================
function AnunciosTab() {
  const qc = useQueryClient();
  const fnList = useServerFn(listAnnouncements);
  const fnCreate = useServerFn(createAnnouncement);
  const fnDelete = useServerFn(deleteAnnouncement);
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["sec-announcements"], queryFn: () => fnList(), retry: false,
  });
  const create = useMutation({
    mutationFn: (v: any) => fnCreate({ data: v }),
    onSuccess: () => { toast.success("Anuncio publicado"); setOpen(false); qc.invalidateQueries({ queryKey: ["sec-announcements"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: (v: any) => fnDelete({ data: v }),
    onSuccess: () => { toast.success("Eliminado"); qc.invalidateQueries({ queryKey: ["sec-announcements"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  if (isError) return <ErrorBox message={(error as any)?.message} />;

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" /> Nuevo anuncio
        </button>
      </div>
      {isLoading ? <p className="text-sm text-muted-foreground">Cargando…</p> : (data ?? []).length === 0 ? (
        <EmptyState label="Sin anuncios" hint="Publica el primero." />
      ) : (
        <div className="space-y-3">
          {(data ?? []).map((a: any) => (
            <div key={a.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium">{a.title}</h3>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{a.urgency}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</p>
                  {a.body && <p className="mt-2 text-sm">{a.body}</p>}
                </div>
                <button onClick={() => { if (confirm("¿Eliminar?")) del.mutate({ id: a.id }); }} className="text-muted-foreground hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <Modal title="Nuevo anuncio" onClose={() => setOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              create.mutate({
                title: String(fd.get("title")),
                body: String(fd.get("body") || ""),
                urgency: String(fd.get("urgency")) as any,
                expires_at: String(fd.get("expires_at") || ""),
              });
            }} className="space-y-3"
          >
            <Field label="Título"><input name="title" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            <Field label="Mensaje"><textarea name="body" rows={4} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Urgencia">
                <select name="urgency" defaultValue="info" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="info">Informativo</option>
                  <option value="importante">Importante</option>
                  <option value="urgente">Urgente</option>
                </select>
              </Field>
              <Field label="Expira (opcional)"><input type="datetime-local" name="expires_at" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            </div>
            <button className="w-full rounded-md bg-primary py-2 text-sm text-primary-foreground hover:bg-primary/90">Publicar</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================ EVENTOS ============================
function EventosTab() {
  const qc = useQueryClient();
  const fnList = useServerFn(listEvents);
  const fnUpsert = useServerFn(upsertEvent);
  const fnDelete = useServerFn(deleteEvent);
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["sec-events"], queryFn: () => fnList(), retry: false,
  });
  const save = useMutation({
    mutationFn: (v: any) => fnUpsert({ data: v }),
    onSuccess: () => { toast.success("Evento guardado"); setOpen(false); qc.invalidateQueries({ queryKey: ["sec-events"] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: (v: any) => fnDelete({ data: v }),
    onSuccess: () => { toast.success("Eliminado"); qc.invalidateQueries({ queryKey: ["sec-events"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  if (isError) return <ErrorBox message={(error as any)?.message} />;

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:bg-primary/90">
          <Plus className="h-4 w-4" /> Nuevo evento
        </button>
      </div>
      {isLoading ? <p className="text-sm text-muted-foreground">Cargando…</p> : (data ?? []).length === 0 ? (
        <EmptyState label="Sin eventos" hint="Crea el primero." />
      ) : (
        <div className="space-y-3">
          {(data ?? []).map((e: any) => (
            <div key={e.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium">{e.title}</h3>
                    {e.category && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{e.category}</span>}
                    {!e.is_published && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">Borrador</span>}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(e.starts_at).toLocaleString()} {e.ends_at && `→ ${new Date(e.ends_at).toLocaleString()}`}
                    {e.location && ` · ${e.location}`}
                  </p>
                  {e.description && <p className="mt-2 text-sm">{e.description}</p>}
                </div>
                <button onClick={() => { if (confirm("¿Eliminar?")) del.mutate({ id: e.id }); }} className="text-muted-foreground hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <Modal title="Nuevo evento" onClose={() => setOpen(false)}>
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              const fd = new FormData(ev.currentTarget);
              save.mutate({
                title: String(fd.get("title")),
                description: String(fd.get("description") || ""),
                starts_at: String(fd.get("starts_at")),
                ends_at: String(fd.get("ends_at") || ""),
                location: String(fd.get("location") || ""),
                category: String(fd.get("category") || ""),
                is_published: fd.get("is_published") === "on",
              });
            }} className="space-y-3"
          >
            <Field label="Título"><input name="title" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Inicio"><input type="datetime-local" name="starts_at" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
              <Field label="Fin"><input type="datetime-local" name="ends_at" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Lugar"><input name="location" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
              <Field label="Categoría">
                <select name="category" defaultValue="academico" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="academico">Académico</option>
                  <option value="deportivo">Deportivo</option>
                  <option value="cultural">Cultural</option>
                  <option value="reunion">Reunión</option>
                  <option value="feriado">Feriado</option>
                </select>
              </Field>
            </div>
            <Field label="Descripción"><textarea name="description" rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="is_published" defaultChecked /> Publicar de inmediato
            </label>
            <button className="w-full rounded-md bg-primary py-2 text-sm text-primary-foreground hover:bg-primary/90">Guardar</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================ MATRÍCULA ============================
function MatriculaTab() {
  const qc = useQueryClient();
  const fnStudents = useServerFn(listStudents);
  const fnClasses = useServerFn(listClassesForEnrollment);
  const fnParents = useServerFn(listParentsForLink);
  const fnDetail = useServerFn(listStudentEnrollments);
  const fnCreateStudent = useServerFn(createStudent);
  const fnCreateParent = useServerFn(createParent);
  const fnEnroll = useServerFn(enrollStudent);
  const fnUnenroll = useServerFn(unenrollStudent);
  const fnLinkParent = useServerFn(linkParent);
  const fnUnlinkParent = useServerFn(unlinkParent);

  const [selected, setSelected] = useState<string>("");
  const [openStudent, setOpenStudent] = useState(false);
  const [openParent, setOpenParent] = useState(false);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);

  const { data: students, refetch: refetchStudents } = useQuery({
    queryKey: ["sec-students"], queryFn: () => fnStudents(),
  });
  const { data: classes } = useQuery({ queryKey: ["sec-classes"], queryFn: () => fnClasses() });
  const { data: parents, refetch: refetchParents } = useQuery({
    queryKey: ["sec-parents"], queryFn: () => fnParents(),
  });
  const { data: detail } = useQuery({
    queryKey: ["sec-student-detail", selected],
    queryFn: () => fnDetail({ data: { student_id: selected } }),
    enabled: !!selected,
  });

  const createStudentM = useMutation({
    mutationFn: (v: any) => fnCreateStudent({ data: v }),
    onSuccess: (r: any) => {
      toast.success(r.created ? "Estudiante creado" : "Estudiante existente actualizado");
      if (r.generated_password) {
        toast.info(`Contraseña generada: ${r.generated_password}`, { duration: 15000 });
      }
      setOpenStudent(false); setSelectedClasses([]);
      qc.invalidateQueries({ queryKey: ["sec-students"] });
      qc.invalidateQueries({ queryKey: ["sec-dir"] });
      setSelected(r.student_id);
    },
    onError: (e: any) => toast.error(e.message),
  });
  const createParentM = useMutation({
    mutationFn: (v: any) => fnCreateParent({ data: v }),
    onSuccess: (r: any) => {
      toast.success(r.created ? "Padre creado" : "Padre existente actualizado");
      if (r.generated_password) {
        toast.info(`Contraseña generada: ${r.generated_password}`, { duration: 15000 });
      }
      setOpenParent(false);
      refetchParents();
      qc.invalidateQueries({ queryKey: ["sec-dir"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const enrollM = useMutation({
    mutationFn: (v: any) => fnEnroll({ data: v }),
    onSuccess: () => { toast.success("Inscripción agregada"); qc.invalidateQueries({ queryKey: ["sec-student-detail", selected] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const unenrollM = useMutation({
    mutationFn: (v: any) => fnUnenroll({ data: v }),
    onSuccess: () => { toast.success("Inscripción eliminada"); qc.invalidateQueries({ queryKey: ["sec-student-detail", selected] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const linkM = useMutation({
    mutationFn: (v: any) => fnLinkParent({ data: v }),
    onSuccess: () => { toast.success("Padre vinculado"); qc.invalidateQueries({ queryKey: ["sec-student-detail", selected] }); },
    onError: (e: any) => toast.error(e.message),
  });
  const unlinkM = useMutation({
    mutationFn: (v: any) => fnUnlinkParent({ data: v }),
    onSuccess: () => { toast.success("Vínculo eliminado"); qc.invalidateQueries({ queryKey: ["sec-student-detail", selected] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const toggleClassSel = (id: string) => setSelectedClasses((prev) =>
    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-medium">Estudiantes</h3>
            <button onClick={() => setOpenStudent(true)} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs text-primary-foreground hover:bg-primary/90">
              <Plus className="h-3.5 w-3.5" /> Nuevo
            </button>
          </div>
          <div className="max-h-[420px] overflow-y-auto rounded-md border border-border">
            {(students ?? []).length === 0 ? (
              <p className="p-4 text-xs text-muted-foreground">Aún no hay estudiantes.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {(students ?? []).map((s: any) => (
                  <li key={s.id}>
                    <button
                      onClick={() => setSelected(s.id)}
                      className={`block w-full px-3 py-2 text-left hover:bg-muted ${selected === s.id ? "bg-muted font-medium" : ""}`}>
                      {s.full_name ?? "—"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-medium">Padres / tutores</h3>
            <button onClick={() => setOpenParent(true)} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-muted">
              <Plus className="h-3.5 w-3.5" /> Nuevo
            </button>
          </div>
          <p className="text-xs text-muted-foreground">{(parents ?? []).length} registrados</p>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-5">
        {!selected ? (
          <EmptyState label="Selecciona un estudiante" hint="O crea uno nuevo para registrar inscripciones y vínculos familiares." />
        ) : (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg">
                {(students ?? []).find((s: any) => s.id === selected)?.full_name ?? "—"}
              </h3>
              <p className="text-xs text-muted-foreground">Ficha de matrícula</p>
            </div>

            {/* Inscripciones */}
            <section>
              <h4 className="mb-2 text-sm font-medium">Inscripciones (cursos / secciones)</h4>
              {(detail?.enrollments ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">Sin inscripciones aún.</p>
              ) : (
                <ul className="space-y-2">
                  {detail!.enrollments.map((e: any) => (
                    <li key={e.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                      <div>
                        <div className="font-medium">{e.class?.name ?? "—"}</div>
                        <div className="text-xs text-muted-foreground">
                          {e.class?.grade_level}{e.class?.section ? ` · Sección ${e.class.section}` : ""}
                        </div>
                      </div>
                      <button onClick={() => { if (confirm("¿Quitar de esta clase?")) unenrollM.mutate({ enrollment_id: e.id }); }}
                        className="text-muted-foreground hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3 flex gap-2">
                <select
                  className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v) { enrollM.mutate({ student_id: selected, class_id: v }); e.target.value = ""; }
                  }}
                  defaultValue="">
                  <option value="">+ Inscribir en clase…</option>
                  {(classes ?? []).map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.grade_level ? `· ${c.grade_level}` : ""}{c.section ? ` ${c.section}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* Padres */}
            <section>
              <h4 className="mb-2 text-sm font-medium">Padres / tutores vinculados</h4>
              {(detail?.parents ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">Sin vínculos aún.</p>
              ) : (
                <ul className="space-y-2">
                  {detail!.parents.map((p: any) => (
                    <li key={p.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                      <div>
                        <div className="font-medium">{p.profile?.full_name ?? "—"}</div>
                        <div className="text-xs text-muted-foreground">
                          {p.relationship ?? "Tutor"}{p.profile?.phone ? ` · ${p.profile.phone}` : ""}
                        </div>
                      </div>
                      <button onClick={() => { if (confirm("¿Eliminar vínculo?")) unlinkM.mutate({ link_id: p.id }); }}
                        className="text-muted-foreground hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="mt-3 grid grid-cols-[1fr_140px_auto] gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  const parent_id = String(fd.get("parent_id") || "");
                  if (!parent_id) { toast.error("Selecciona un padre"); return; }
                  linkM.mutate({
                    student_id: selected,
                    parent_id,
                    relationship: String(fd.get("relationship") || ""),
                  });
                  (e.currentTarget as HTMLFormElement).reset();
                }}>
                <select name="parent_id" required className="rounded-md border border-input bg-background px-3 py-2 text-sm" defaultValue="">
                  <option value="">+ Vincular padre…</option>
                  {(parents ?? []).map((p: any) => (
                    <option key={p.id} value={p.id}>{p.full_name}{p.phone ? ` · ${p.phone}` : ""}</option>
                  ))}
                </select>
                <input name="relationship" placeholder="Parentesco (Padre, Madre…)" className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
                <button className="inline-flex items-center gap-1 rounded-md bg-foreground px-3 py-2 text-xs text-background hover:opacity-90">
                  <Link2 className="h-3.5 w-3.5" /> Vincular
                </button>
              </form>
            </section>
          </div>
        )}
      </div>

      {/* Modal: nuevo estudiante */}
      {openStudent && (
        <Modal title="Registrar nuevo estudiante" onClose={() => { setOpenStudent(false); setSelectedClasses([]); }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              createStudentM.mutate({
                email: String(fd.get("email")),
                full_name: String(fd.get("full_name")),
                password: String(fd.get("password") || ""),
                phone: String(fd.get("phone") || ""),
                class_ids: selectedClasses,
                parent_id: String(fd.get("parent_id") || ""),
                parent_relationship: String(fd.get("parent_relationship") || ""),
              });
            }} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Nombre completo *"><input name="full_name" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
              <Field label="Teléfono"><input name="phone" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Email *"><input type="email" name="email" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
              <Field label="Contraseña (opcional)"><input name="password" minLength={8} placeholder="Se genera si vacía" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            </div>
            <Field label="Inscribir en clases (cursos / secciones)">
              <div className="max-h-40 overflow-y-auto rounded-md border border-input p-2">
                {(classes ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">No hay clases creadas aún.</p>
                ) : (classes ?? []).map((c: any) => (
                  <label key={c.id} className="flex items-center gap-2 py-1 text-sm">
                    <input type="checkbox" checked={selectedClasses.includes(c.id)} onChange={() => toggleClassSel(c.id)} />
                    <span>{c.name}{c.grade_level ? ` · ${c.grade_level}` : ""}{c.section ? ` ${c.section}` : ""}</span>
                  </label>
                ))}
              </div>
            </Field>
            <div className="grid grid-cols-[1fr_140px] gap-3">
              <Field label="Vincular padre (opcional)">
                <select name="parent_id" defaultValue="" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="">—</option>
                  {(parents ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </select>
              </Field>
              <Field label="Parentesco"><input name="parent_relationship" placeholder="Padre, Madre…" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            </div>
            <button disabled={createStudentM.isPending} className="w-full rounded-md bg-primary py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
              {createStudentM.isPending ? "Creando…" : "Crear estudiante"}
            </button>
          </form>
        </Modal>
      )}

      {/* Modal: nuevo padre */}
      {openParent && (
        <Modal title="Registrar nuevo padre / tutor" onClose={() => setOpenParent(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              createParentM.mutate({
                email: String(fd.get("email")),
                full_name: String(fd.get("full_name")),
                phone: String(fd.get("phone") || ""),
                password: String(fd.get("password") || ""),
              });
            }} className="space-y-3">
            <Field label="Nombre completo *"><input name="full_name" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Email *"><input type="email" name="email" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
              <Field label="Teléfono"><input name="phone" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            </div>
            <Field label="Contraseña (opcional)"><input name="password" minLength={8} placeholder="Se genera si vacía" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field>
            <button disabled={createParentM.isPending} className="w-full rounded-md bg-primary py-2 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
              {createParentM.isPending ? "Creando…" : "Crear padre"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ============================ helpers ============================
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-lg border border-border bg-card p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg">{title}</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
function EmptyState({ label, hint }: { label: string; hint: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border p-10 text-center">
      <GraduationCap className="mx-auto h-8 w-8 text-muted-foreground" />
      <h3 className="mt-2 font-medium">{label}</h3>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}
function ErrorBox({ message }: { message?: string }) {
  return (
    <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
      {message ?? "Error cargando los datos."}
    </div>
  );
}
