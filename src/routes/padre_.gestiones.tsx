import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { ArrowLeft, FileSignature, CalendarClock, ClipboardCheck, Plus, Trash2, X, CheckCircle2, XCircle, Clock } from "lucide-react";
import { getMyChildren } from "@/lib/academic.functions";
import {
  listConsentsForParent, signConsent,
  listAbsenceJustifications, submitAbsenceJustification, deleteAbsenceJustification,
  listAppointmentRequests, requestAppointment, cancelAppointmentRequest,
  listBookableStaff,
} from "@/lib/parent-extras.functions";

export const Route = createFileRoute("/padre_/gestiones")({
  head: () => ({ meta: [{ title: "Gestiones — Portal de padres" }] }),
  component: ParentExtras,
});

type Tab = "consents" | "absences" | "appointments";

function ParentExtras() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("consents");
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  return (
    <div className="min-h-screen bg-muted/20">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/padre" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Portal de padres
          </Link>
          <div className="font-display text-base font-semibold">Gestiones del padre</div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap gap-2 border-b border-border">
          <TabBtn active={tab === "consents"} onClick={() => setTab("consents")} icon={<FileSignature className="h-4 w-4" />}>
            Autorizaciones
          </TabBtn>
          <TabBtn active={tab === "absences"} onClick={() => setTab("absences")} icon={<ClipboardCheck className="h-4 w-4" />}>
            Justificar inasistencias
          </TabBtn>
          <TabBtn active={tab === "appointments"} onClick={() => setTab("appointments")} icon={<CalendarClock className="h-4 w-4" />}>
            Citas
          </TabBtn>
        </div>

        {tab === "consents" && <ConsentsPanel />}
        {tab === "absences" && <AbsencesPanel />}
        {tab === "appointments" && <AppointmentsPanel />}
      </main>
    </div>
  );
}

function TabBtn({ active, onClick, icon, children }: any) {
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition ${active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
      {icon} {children}
    </button>
  );
}

// ========== CONSENTS ==========
function ConsentsPanel() {
  const qc = useQueryClient();
  const list = useServerFn(listConsentsForParent);
  const sign = useServerFn(signConsent);
  const [signing, setSigning] = useState<any | null>(null);

  const { data = [], isLoading } = useQuery({ queryKey: ["parent-consents"], queryFn: () => list() });
  const mut = useMutation({
    mutationFn: (d: any) => sign({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["parent-consents"] }); setSigning(null); toast.success("Firmado"); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <section>
      <h2 className="font-display text-2xl">Autorizaciones y consentimientos</h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">Documentos enviados por el colegio para tu firma digital.</p>
      {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : data.length === 0 ? (
        <Empty>No hay autorizaciones pendientes.</Empty>
      ) : (
        <div className="space-y-3">
          {data.map((c: any) => (
            <div key={`${c.id}-${c.student_id}`} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">{c.category || "Autorización"} · {c.student_name}</div>
                  <h3 className="mt-0.5 font-display text-lg">{c.title}</h3>
                  {c.description && <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">{c.description}</p>}
                  {c.due_date && <p className="mt-2 text-xs text-amber-700">Fecha límite: {new Date(c.due_date).toLocaleDateString("es-DO")}</p>}
                </div>
                <div className="text-right">
                  {c.response ? (
                    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${c.response.decision === "approved" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                      {c.response.decision === "approved" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                      {c.response.decision === "approved" ? "Autorizado" : "No autorizado"}
                    </span>
                  ) : (
                    <button onClick={() => setSigning(c)} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90">
                      Firmar
                    </button>
                  )}
                  {c.response && (
                    <div className="mt-1 text-xs text-muted-foreground">Firmado por {c.response.signature_name} · {new Date(c.response.signed_at).toLocaleString("es-DO")}</div>
                  )}
                </div>
              </div>
              {c.response && (
                <button onClick={() => setSigning(c)} className="mt-3 text-xs text-primary hover:underline">Cambiar respuesta</button>
              )}
            </div>
          ))}
        </div>
      )}

      {signing && <SignDialog item={signing} onClose={() => setSigning(null)} onSubmit={(d: any) => mut.mutate(d)} loading={mut.isPending} />}
    </section>
  );
}

function SignDialog({ item, onClose, onSubmit, loading }: any) {
  const [decision, setDecision] = useState<"approved" | "denied">(item.response?.decision ?? "approved");
  const [name, setName] = useState(item.response?.signature_name ?? "");
  const [notes, setNotes] = useState(item.response?.notes ?? "");
  return (
    <Modal onClose={onClose} title={`Firmar: ${item.title}`}>
      <p className="text-xs text-muted-foreground">Estudiante: <strong>{item.student_name}</strong></p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setDecision("approved")} className={`rounded-md border px-3 py-2 text-sm font-medium ${decision === "approved" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-border"}`}>
          Autorizo
        </button>
        <button type="button" onClick={() => setDecision("denied")} className={`rounded-md border px-3 py-2 text-sm font-medium ${decision === "denied" ? "border-rose-500 bg-rose-50 text-rose-700" : "border-border"}`}>
          No autorizo
        </button>
      </div>
      <div className="mt-4">
        <label className="block text-xs font-medium text-muted-foreground">Tu nombre completo (firma digital)</label>
        <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" required />
      </div>
      <div className="mt-3">
        <label className="block text-xs font-medium text-muted-foreground">Observaciones (opcional)</label>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">Al confirmar declaro que la información es correcta. Se registrará fecha y hora.</p>
      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-md px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
        <button disabled={loading || name.trim().length < 2} onClick={() => onSubmit({ request_id: item.id, student_id: item.student_id, decision, signature_name: name.trim(), notes })}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
          {loading ? "Firmando…" : "Confirmar y firmar"}
        </button>
      </div>
    </Modal>
  );
}

// ========== ABSENCES ==========
function AbsencesPanel() {
  const qc = useQueryClient();
  const list = useServerFn(listAbsenceJustifications);
  const submit = useServerFn(submitAbsenceJustification);
  const del = useServerFn(deleteAbsenceJustification);
  const fnKids = useServerFn(getMyChildren);
  const [editing, setEditing] = useState<any | null>(null);

  const { data = [], isLoading } = useQuery({ queryKey: ["parent-absences"], queryFn: () => list() });
  const { data: kids = [] } = useQuery({ queryKey: ["my-kids"], queryFn: () => fnKids() });

  const saveMut = useMutation({
    mutationFn: (d: any) => submit({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["parent-absences"] }); setEditing(null); toast.success("Justificación enviada"); },
    onError: (e: any) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["parent-absences"] }); toast.success("Eliminada"); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <section>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 className="font-display text-2xl">Justificar inasistencias</h2>
          <p className="mt-1 text-sm text-muted-foreground">Informa al colegio el motivo de una ausencia. El profesor revisa y aprueba.</p>
        </div>
        <button onClick={() => setEditing({ student_id: kids[0]?.id ?? "", absence_date: new Date().toISOString().slice(0, 10), reason: "", attachment_url: "" })}
          disabled={kids.length === 0}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
          <Plus className="h-4 w-4" /> Nueva justificación
        </button>
      </div>

      {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : data.length === 0 ? (
        <Empty>No has enviado justificaciones aún.</Empty>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr><th className="px-4 py-2">Estudiante</th><th className="px-4 py-2">Fecha</th><th className="px-4 py-2">Motivo</th><th className="px-4 py-2">Estado</th><th /></tr>
            </thead>
            <tbody>
              {data.map((a: any) => (
                <tr key={a.id} className="border-t border-border">
                  <td className="px-4 py-2 font-medium">{a.student_name}</td>
                  <td className="px-4 py-2">{new Date(a.absence_date).toLocaleDateString("es-DO")}</td>
                  <td className="px-4 py-2 max-w-md truncate">{a.reason}</td>
                  <td className="px-4 py-2"><StatusBadge status={a.status} /></td>
                  <td className="px-4 py-2 text-right">
                    {a.status === "pending" && (
                      <button onClick={() => { if (confirm("¿Eliminar justificación?")) delMut.mutate(a.id); }} className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal onClose={() => setEditing(null)} title="Justificar inasistencia">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground">Estudiante</label>
              <select value={editing.student_id} onChange={(e) => setEditing({ ...editing, student_id: e.target.value })}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {kids.map((k: any) => <option key={k.id} value={k.id}>{k.full_name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground">Fecha de la inasistencia</label>
              <input type="date" value={editing.absence_date} onChange={(e) => setEditing({ ...editing, absence_date: e.target.value })}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground">Motivo</label>
              <textarea value={editing.reason} onChange={(e) => setEditing({ ...editing, reason: e.target.value })} rows={4}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground">URL de comprobante (opcional)</label>
              <input type="url" value={editing.attachment_url} onChange={(e) => setEditing({ ...editing, attachment_url: e.target.value })}
                placeholder="https://…" className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setEditing(null)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
            <button disabled={saveMut.isPending || !editing.student_id || editing.reason.trim().length < 3}
              onClick={() => saveMut.mutate(editing)}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
              {saveMut.isPending ? "Enviando…" : "Enviar justificación"}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { cls: string; label: string; Icon: any }> = {
    pending: { cls: "bg-amber-100 text-amber-800", label: "Pendiente", Icon: Clock },
    approved: { cls: "bg-emerald-100 text-emerald-700", label: "Aprobada", Icon: CheckCircle2 },
    rejected: { cls: "bg-rose-100 text-rose-700", label: "Rechazada", Icon: XCircle },
    accepted: { cls: "bg-emerald-100 text-emerald-700", label: "Aceptada", Icon: CheckCircle2 },
    rescheduled: { cls: "bg-blue-100 text-blue-700", label: "Reprogramada", Icon: Clock },
    declined: { cls: "bg-rose-100 text-rose-700", label: "Rechazada", Icon: XCircle },
    cancelled: { cls: "bg-muted text-muted-foreground", label: "Cancelada", Icon: XCircle },
    completed: { cls: "bg-emerald-100 text-emerald-700", label: "Completada", Icon: CheckCircle2 },
  };
  const m = map[status] ?? { cls: "bg-muted text-muted-foreground", label: status, Icon: Clock };
  const I = m.Icon;
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${m.cls}`}><I className="h-3 w-3" /> {m.label}</span>;
}

// ========== APPOINTMENTS ==========
function AppointmentsPanel() {
  const qc = useQueryClient();
  const list = useServerFn(listAppointmentRequests);
  const req = useServerFn(requestAppointment);
  const cancel = useServerFn(cancelAppointmentRequest);
  const fnStaff = useServerFn(listBookableStaff);
  const fnKids = useServerFn(getMyChildren);
  const [editing, setEditing] = useState<any | null>(null);

  const { data = [], isLoading } = useQuery({ queryKey: ["parent-appts"], queryFn: () => list() });
  const { data: staff = [] } = useQuery({ queryKey: ["bookable-staff"], queryFn: () => fnStaff() });
  const { data: kids = [] } = useQuery({ queryKey: ["my-kids"], queryFn: () => fnKids() });

  const saveMut = useMutation({
    mutationFn: (d: any) => req({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["parent-appts"] }); setEditing(null); toast.success("Solicitud enviada"); },
    onError: (e: any) => toast.error(e.message),
  });
  const cancelMut = useMutation({
    mutationFn: (id: string) => cancel({ data: { id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["parent-appts"] }); toast.success("Cancelada"); },
    onError: (e: any) => toast.error(e.message),
  });

  const newAppt = () => {
    const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0);
    setEditing({
      student_id: kids[0]?.id ?? "",
      target_user_id: staff[0]?.id ?? "",
      target_role: staff[0]?.role ?? "teacher",
      subject: "",
      reason: "",
      modality: "in_person",
      preferred_at: new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16),
      alternative_at: "",
    });
  };

  return (
    <section>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 className="font-display text-2xl">Citas con docente / psicólogo</h2>
          <p className="mt-1 text-sm text-muted-foreground">Solicita una reunión y recibe confirmación o reprogramación.</p>
        </div>
        <button onClick={newAppt} disabled={kids.length === 0 || staff.length === 0}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
          <Plus className="h-4 w-4" /> Solicitar cita
        </button>
      </div>

      {isLoading ? <div className="text-sm text-muted-foreground">Cargando…</div> : data.length === 0 ? (
        <Empty>No has solicitado citas aún.</Empty>
      ) : (
        <div className="space-y-2">
          {data.map((a: any) => (
            <div key={a.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">{a.target_role === "psychologist" ? "Psicólogo/a" : "Docente"} · {a.target_name}</div>
                  <h3 className="mt-0.5 font-medium">{a.subject}</h3>
                  <p className="text-xs text-muted-foreground">Estudiante: {a.student_name}</p>
                  {a.reason && <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">{a.reason}</p>}
                  <div className="mt-2 grid grid-cols-1 gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                    <div>Preferido: <strong>{new Date(a.preferred_at).toLocaleString("es-DO")}</strong></div>
                    {a.alternative_at && <div>Alternativa: {new Date(a.alternative_at).toLocaleString("es-DO")}</div>}
                    {a.confirmed_at && <div className="text-emerald-700">Confirmado: {new Date(a.confirmed_at).toLocaleString("es-DO")}</div>}
                  </div>
                  {a.staff_notes && <p className="mt-2 rounded-md bg-muted/40 p-2 text-xs">Nota del personal: {a.staff_notes}</p>}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <StatusBadge status={a.status} />
                  {["pending", "rescheduled", "accepted"].includes(a.status) && (
                    <button onClick={() => { if (confirm("¿Cancelar solicitud?")) cancelMut.mutate(a.id); }}
                      className="text-xs text-rose-600 hover:underline">Cancelar</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Modal onClose={() => setEditing(null)} title="Solicitar cita">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-muted-foreground">Estudiante</label>
              <select value={editing.student_id} onChange={(e) => setEditing({ ...editing, student_id: e.target.value })}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {kids.map((k: any) => <option key={k.id} value={k.id}>{k.full_name}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-muted-foreground">Con quién</label>
              <select value={editing.target_user_id}
                onChange={(e) => {
                  const s = (staff as any[]).find((x) => x.id === e.target.value);
                  setEditing({ ...editing, target_user_id: e.target.value, target_role: s?.role ?? "teacher" });
                }}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {(staff as any[]).map((s) => <option key={s.id} value={s.id}>{s.full_name} — {s.role === "psychologist" ? "Psicólogo/a" : "Docente"}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-muted-foreground">Asunto</label>
              <input value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground">Fecha/hora preferida</label>
              <input type="datetime-local" value={editing.preferred_at} onChange={(e) => setEditing({ ...editing, preferred_at: e.target.value })}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground">Alternativa (opcional)</label>
              <input type="datetime-local" value={editing.alternative_at} onChange={(e) => setEditing({ ...editing, alternative_at: e.target.value })}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-muted-foreground">Modalidad</label>
              <select value={editing.modality} onChange={(e) => setEditing({ ...editing, modality: e.target.value })}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="in_person">Presencial</option>
                <option value="virtual">Virtual</option>
                <option value="phone">Teléfono</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-muted-foreground">Detalle / motivo</label>
              <textarea value={editing.reason} onChange={(e) => setEditing({ ...editing, reason: e.target.value })} rows={3}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setEditing(null)} className="rounded-md px-3 py-2 text-sm hover:bg-muted">Cancelar</button>
            <button disabled={saveMut.isPending || !editing.subject || !editing.target_user_id}
              onClick={() => {
                const iso = new Date(editing.preferred_at).toISOString();
                const altIso = editing.alternative_at ? new Date(editing.alternative_at).toISOString() : "";
                saveMut.mutate({ ...editing, preferred_at: iso, alternative_at: altIso });
              }}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
              {saveMut.isPending ? "Enviando…" : "Enviar solicitud"}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

// ========== reusable ==========
function Empty({ children }: any) {
  return <div className="rounded-lg border border-dashed border-border bg-muted/20 p-10 text-center text-sm text-muted-foreground">{children}</div>;
}
function Modal({ children, onClose, title }: any) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-xl">{title}</h3>
          <button onClick={onClose}><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
