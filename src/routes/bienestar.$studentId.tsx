import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getStudent, setRisk,
  listLogs, createLog, deleteLog,
  listReferrals, createReferral, updateReferralStatus,
  createSignature, listSignatures,
} from "@/lib/wellbeing.functions";
import { useAuth } from "@/hooks/use-auth";
import { SignaturePad, sha256Hex } from "@/components/signature-pad";
import { ArrowLeft, HeartPulse, Lock, FileSignature, Send, NotebookPen, Trash2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/bienestar/$studentId")({
  head: () => ({ meta: [{ title: "Ficha — Bienestar Psicológico" }] }),
  component: StudentDetail,
});

type Tab = "ficha" | "bitacora" | "derivaciones";

const riskMeta: Record<string, { label: string; cls: string; dot: string }> = {
  green: { label: "Estable", cls: "bg-emerald-100 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  yellow: { label: "Seguimiento", cls: "bg-amber-100 text-amber-800 border-amber-200", dot: "bg-amber-500" },
  red: { label: "Prioridad", cls: "bg-rose-100 text-rose-700 border-rose-200", dot: "bg-rose-500" },
};

function StudentDetail() {
  const { studentId } = Route.useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("ficha");

  const fnGet = useServerFn(getStudent);
  const fnRisk = useServerFn(setRisk);

  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);

  const { data: student } = useQuery({
    queryKey: ["wb-student", studentId],
    queryFn: () => fnGet({ data: { id: studentId } }),
    enabled: !!user,
  });

  const riskMut = useMutation({
    mutationFn: (risk: "green" | "yellow" | "red") => fnRisk({ data: { id: studentId, risk } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["wb-student", studentId] }); toast.success("Semáforo actualizado"); },
  });

  if (!student) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Cargando…</div>;
  }

  const r = riskMeta[(student as any).current_risk] ?? riskMeta.green;

  return (
    <div className="min-h-screen bg-[#F4F7F6]">
      <header className="border-b border-emerald-900/10 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/bienestar" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Fichas
          </Link>
          <div className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-[#3F7D6B]" />
            <span className="text-xs uppercase tracking-[0.15em] text-muted-foreground">Bienestar</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="rounded-lg border border-emerald-900/10 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl">{(student as any).full_name}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {[(student as any).grade, (student as any).section].filter(Boolean).join(" · ") || "Sin curso"}
                {(student as any).birthdate ? ` · ${new Date((student as any).birthdate).toLocaleDateString("es-DO")}` : ""}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${r.cls}`}>
                <span className={`h-2 w-2 rounded-full ${r.dot}`} /> {r.label}
              </span>
              <div className="flex gap-1">
                {(["green", "yellow", "red"] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => riskMut.mutate(k)}
                    className={`h-6 w-6 rounded-full border-2 ${riskMeta[k].dot} ${(student as any).current_risk === k ? "border-foreground" : "border-transparent"}`}
                    title={riskMeta[k].label}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex gap-1 border-b border-emerald-900/10">
          {([
            ["ficha", "Ficha"],
            ["bitacora", "Bitácora cifrada"],
            ["derivaciones", "Derivaciones"],
          ] as [Tab, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === k ? "border-[#3F7D6B] text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {tab === "ficha" && <FichaPanel student={student} />}
          {tab === "bitacora" && <BitacoraPanel studentId={studentId} authorId={user?.id ?? ""} />}
          {tab === "derivaciones" && <DerivacionesPanel studentId={studentId} />}
        </div>
      </main>
    </div>
  );
}

// ============ FICHA ============
function FichaPanel({ student }: { student: any }) {
  const entries = [
    ["Tutor", student.guardian_name],
    ["Tel. tutor", student.guardian_phone],
    ["Email tutor", student.guardian_email],
    ["Fecha de nacimiento", student.birthdate ? new Date(student.birthdate).toLocaleDateString("es-DO") : null],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <div className="rounded-lg border border-emerald-900/10 bg-white p-6">
      <h2 className="font-display text-lg">Datos básicos</h2>
      <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {entries.length === 0 ? (
          <div className="text-sm text-muted-foreground">Sin información adicional registrada.</div>
        ) : entries.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">{k}</dt>
            <dd className="text-sm">{v}</dd>
          </div>
        ))}
      </dl>
      {student.background && (
        <div className="mt-6">
          <h3 className="text-xs uppercase tracking-wider text-muted-foreground">Antecedentes</h3>
          <p className="mt-1 whitespace-pre-wrap text-sm">{student.background}</p>
        </div>
      )}
    </div>
  );
}

// ============ BITÁCORA ============
function BitacoraPanel({ studentId, authorId }: { studentId: string; authorId: string }) {
  const qc = useQueryClient();
  const fnList = useServerFn(listLogs);
  const fnCreate = useServerFn(createLog);
  const fnDelete = useServerFn(deleteLog);

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["wb-logs", studentId],
    queryFn: () => fnList({ data: { studentId } }),
  });

  const create = useMutation({
    mutationFn: (d: any) => fnCreate({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["wb-logs", studentId] }); toast.success("Nota cifrada y guardada"); },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  const del = useMutation({
    mutationFn: (id: string) => fnDelete({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["wb-logs", studentId] }),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        {isLoading ? (
          <div className="text-sm text-muted-foreground">Descifrando…</div>
        ) : logs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-emerald-900/15 bg-white p-8 text-center text-sm text-muted-foreground">
            Sin entradas en la bitácora.
          </div>
        ) : logs.map((l: any) => (
          <article key={l.id} className="rounded-lg border border-emerald-900/10 bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-medium">{l.title}</h3>
                <div className="mt-0.5 text-xs text-muted-foreground inline-flex items-center gap-1.5">
                  <Lock className="h-3 w-3" /> {new Date(l.session_date).toLocaleDateString("es-DO")}
                  {l.risk_at_session && (
                    <span className={`ml-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 ${riskMeta[l.risk_at_session]?.cls}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${riskMeta[l.risk_at_session]?.dot}`} /> {riskMeta[l.risk_at_session]?.label}
                    </span>
                  )}
                </div>
              </div>
              {l.author_id === authorId && (
                <button onClick={() => del.mutate(l.id)} className="text-muted-foreground hover:text-rose-600" title="Eliminar">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{l.body}</p>
            <LogSignatureRow logId={l.id} title={l.title} body={l.body} />
          </article>
        ))}
      </div>

      <aside className="lg:sticky lg:top-6 h-fit">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const body = String(fd.get("body") || "");
            if (!body.trim()) return;
            create.mutate({
              student_id: studentId,
              session_date: String(fd.get("session_date") || new Date().toISOString().slice(0, 10)),
              title: String(fd.get("title") || ""),
              body,
              risk_at_session: (fd.get("risk_at_session") as string) || undefined,
            });
            (e.target as HTMLFormElement).reset();
          }}
          className="rounded-lg border border-emerald-900/10 bg-white p-5"
        >
          <h3 className="font-display text-base inline-flex items-center gap-2">
            <NotebookPen className="h-4 w-4 text-[#3F7D6B]" /> Nueva entrada
          </h3>
          <p className="mt-1 text-xs text-muted-foreground inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3 w-3" /> Se cifra con AES-256 antes de guardarse.
          </p>
          <div className="mt-3 space-y-2.5">
            <input name="title" required maxLength={200} placeholder="Título" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input name="session_date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="rounded-md border border-input bg-background px-3 py-2 text-sm" />
              <select name="risk_at_session" defaultValue="" className="rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="">Semáforo…</option>
                <option value="green">Estable</option>
                <option value="yellow">Seguimiento</option>
                <option value="red">Prioridad</option>
              </select>
            </div>
            <textarea name="body" required rows={6} placeholder="Nota de sesión…" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </div>
          <button disabled={create.isPending} className="mt-3 w-full rounded-md bg-[#3F7D6B] px-3 py-2 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
            {create.isPending ? "Cifrando…" : "Guardar nota cifrada"}
          </button>
        </form>
      </aside>
    </div>
  );
}

function LogSignatureRow({ logId, title, body }: { logId: string; title: string; body: string }) {
  const [open, setOpen] = useState(false);
  const fnList = useServerFn(listSignatures);
  const { data: sigs = [] } = useQuery({
    queryKey: ["wb-sig", "log", logId],
    queryFn: () => fnList({ data: { subject_type: "log", subject_id: logId } }),
  });
  return (
    <div className="mt-4 border-t border-emerald-900/5 pt-3">
      {sigs.length > 0 ? (
        <div className="space-y-2">
          {sigs.map((s: any) => (
            <div key={s.id} className="flex items-center gap-3 rounded-md bg-emerald-50/40 p-2 text-xs">
              {s.signature_image && <img src={s.signature_image} alt="firma" className="h-10 w-20 rounded border border-emerald-900/10 bg-white object-contain" />}
              <div>
                <div className="font-medium">{s.signer_name} · <span className="text-muted-foreground">{s.signer_role}</span></div>
                <div className="text-muted-foreground">Firmado {new Date(s.signed_at).toLocaleString("es-DO")}</div>
                <div className="font-mono text-[10px] text-muted-foreground truncate" title={s.content_hash}>SHA-256: {s.content_hash.slice(0, 24)}…</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <button onClick={() => setOpen((v) => !v)} className="text-xs font-medium text-[#3F7D6B] inline-flex items-center gap-1.5">
          <FileSignature className="h-3.5 w-3.5" /> {open ? "Cancelar firma" : "Firmar nota"}
        </button>
      )}
      {open && sigs.length === 0 && (
        <SignBlock subjectType="log" subjectId={logId} contentToHash={`${title}\n\n${body}`} onDone={() => setOpen(false)} />
      )}
    </div>
  );
}

// ============ DERIVACIONES ============
function DerivacionesPanel({ studentId }: { studentId: string }) {
  const qc = useQueryClient();
  const fnList = useServerFn(listReferrals);
  const fnCreate = useServerFn(createReferral);
  const fnStatus = useServerFn(updateReferralStatus);

  const { data: refs = [] } = useQuery({
    queryKey: ["wb-refs", studentId],
    queryFn: () => fnList({ data: { studentId } }),
  });

  const create = useMutation({
    mutationFn: (d: any) => fnCreate({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["wb-refs", studentId] }); toast.success("Derivación registrada"); },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  const setStatus = useMutation({
    mutationFn: (v: { id: string; status: any }) => fnStatus({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["wb-refs", studentId] }),
  });

  const statusLabel: Record<string, string> = {
    pending: "Pendiente", in_progress: "En curso", completed: "Completada", cancelled: "Cancelada",
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        {refs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-emerald-900/15 bg-white p-8 text-center text-sm text-muted-foreground">
            Sin derivaciones registradas.
          </div>
        ) : refs.map((r: any) => (
          <article key={r.id} className="rounded-lg border border-emerald-900/10 bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">
                  {r.referral_type === "external" ? "Especialista externo" : "Profesional interno"}
                </div>
                <h3 className="font-medium">{r.specialist_name}</h3>
                {r.specialist_contact && <div className="text-xs text-muted-foreground">{r.specialist_contact}</div>}
              </div>
              <select
                value={r.status}
                onChange={(e) => setStatus.mutate({ id: r.id, status: e.target.value })}
                className="rounded-md border border-input bg-background px-2 py-1 text-xs"
              >
                {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <p className="mt-3 text-sm"><span className="text-xs uppercase tracking-wider text-muted-foreground">Motivo · </span>{r.reason}</p>
            {r.notes && <p className="mt-2 text-sm text-muted-foreground">{r.notes}</p>}
            <ReferralSignature referral={r} />
          </article>
        ))}
      </div>

      <aside className="lg:sticky lg:top-6 h-fit">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            create.mutate({
              student_id: studentId,
              referral_type: fd.get("referral_type"),
              specialist_name: fd.get("specialist_name"),
              specialist_contact: fd.get("specialist_contact"),
              reason: fd.get("reason"),
              notes: fd.get("notes"),
            });
            (e.target as HTMLFormElement).reset();
          }}
          className="rounded-lg border border-emerald-900/10 bg-white p-5"
        >
          <h3 className="font-display text-base inline-flex items-center gap-2">
            <Send className="h-4 w-4 text-[#3F7D6B]" /> Nueva derivación
          </h3>
          <div className="mt-3 space-y-2.5">
            <select name="referral_type" defaultValue="external" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
              <option value="external">Especialista externo</option>
              <option value="internal">Profesional interno</option>
            </select>
            <input name="specialist_name" required placeholder="Nombre del especialista" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <input name="specialist_contact" placeholder="Contacto (tel/email)" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <textarea name="reason" required rows={3} placeholder="Motivo de la derivación" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <textarea name="notes" rows={2} placeholder="Notas internas (opcional)" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </div>
          <button disabled={create.isPending} className="mt-3 w-full rounded-md bg-[#3F7D6B] px-3 py-2 text-sm font-medium text-white hover:bg-[#346759] disabled:opacity-60">
            {create.isPending ? "Guardando…" : "Registrar derivación"}
          </button>
        </form>
      </aside>
    </div>
  );
}

function ReferralSignature({ referral }: { referral: any }) {
  const [open, setOpen] = useState(false);
  const fnList = useServerFn(listSignatures);
  const { data: sigs = [] } = useQuery({
    queryKey: ["wb-sig", "referral", referral.id],
    queryFn: () => fnList({ data: { subject_type: "referral", subject_id: referral.id } }),
  });
  const content = useMemo(
    () => `${referral.specialist_name}\n${referral.referral_type}\n${referral.reason}\n${referral.notes ?? ""}`,
    [referral],
  );
  return (
    <div className="mt-4 border-t border-emerald-900/5 pt-3">
      {sigs.length > 0 ? (
        sigs.map((s: any) => (
          <div key={s.id} className="flex items-center gap-3 rounded-md bg-emerald-50/40 p-2 text-xs">
            {s.signature_image && <img src={s.signature_image} alt="firma" className="h-10 w-20 rounded border border-emerald-900/10 bg-white object-contain" />}
            <div>
              <div className="font-medium">{s.signer_name} · <span className="text-muted-foreground">{s.signer_role}</span></div>
              <div className="text-muted-foreground">Firmado {new Date(s.signed_at).toLocaleString("es-DO")}</div>
            </div>
          </div>
        ))
      ) : (
        <button onClick={() => setOpen((v) => !v)} className="text-xs font-medium text-[#3F7D6B] inline-flex items-center gap-1.5">
          <FileSignature className="h-3.5 w-3.5" /> {open ? "Cancelar firma" : "Firmar derivación"}
        </button>
      )}
      {open && sigs.length === 0 && (
        <SignBlock subjectType="referral" subjectId={referral.id} contentToHash={content} onDone={() => setOpen(false)} />
      )}
    </div>
  );
}

// ============ FIRMA BLOCK ============
function SignBlock({
  subjectType, subjectId, contentToHash, onDone,
}: { subjectType: "referral" | "log" | "report"; subjectId: string; contentToHash: string; onDone: () => void }) {
  const qc = useQueryClient();
  const [sig, setSig] = useState<string | null>(null);
  const [role, setRole] = useState("Psicólogo/a");
  const fnSign = useServerFn(createSignature);
  const mut = useMutation({
    mutationFn: async () => {
      const hash = await sha256Hex(contentToHash);
      return fnSign({
        data: {
          subject_type: subjectType,
          subject_id: subjectId,
          content_hash: hash,
          signature_image: sig ?? undefined,
          signer_role: role,
        },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["wb-sig", subjectType, subjectId] });
      toast.success("Documento firmado");
      onDone();
    },
    onError: (e: any) => toast.error(e.message ?? "Error"),
  });
  return (
    <div className="mt-3 rounded-md border border-emerald-900/10 bg-emerald-50/30 p-3">
      <div className="mb-2 grid grid-cols-2 gap-2">
        <input value={role} onChange={(e) => setRole(e.target.value)} className="rounded-md border border-input bg-background px-2 py-1 text-xs" placeholder="Rol del firmante" />
      </div>
      <SignaturePad onChange={setSig} />
      <button
        disabled={mut.isPending}
        onClick={() => mut.mutate()}
        className="mt-2 w-full rounded-md bg-[#0F2A4A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0a1f37] disabled:opacity-60"
      >
        {mut.isPending ? "Firmando…" : "Confirmar firma"}
      </button>
    </div>
  );
}
