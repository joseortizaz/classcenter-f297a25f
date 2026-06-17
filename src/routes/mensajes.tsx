import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { AppShell } from "@/components/app-shell";
import { listThreads, getThread, sendMessage, listDirectory } from "@/lib/academic.functions";
import { toast } from "sonner";
import { Send, Plus } from "lucide-react";

export const Route = createFileRoute("/mensajes")({
  head: () => ({ meta: [{ title: "Mensajes — Class Center" }] }),
  component: Messages,
});

function Messages() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!loading && !user) navigate({ to: "/auth" }); }, [user, loading, navigate]);
  const qc = useQueryClient();
  const fnThreads = useServerFn(listThreads);
  const fnThread = useServerFn(getThread);
  const fnSend = useServerFn(sendMessage);
  const fnDir = useServerFn(listDirectory);
  const { data: threads = [] } = useQuery({ queryKey: ["threads"], queryFn: () => fnThreads(), enabled: !!user });
  const [active, setActive] = useState<{ thread_id: string; other_id: string; other_name: string } | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const { data: messages = [] } = useQuery({
    queryKey: ["thread", active?.thread_id],
    queryFn: () => fnThread({ data: { thread_id: active!.thread_id } }),
    enabled: !!active,
  });
  const send = useMutation({
    mutationFn: () => fnSend({ data: { recipient_id: active!.other_id, body: draft, thread_id: active!.thread_id } }),
    onSuccess: () => { setDraft(""); qc.invalidateQueries({ queryKey: ["thread", active!.thread_id] }); qc.invalidateQueries({ queryKey: ["threads"] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <AppShell
      title="Mensajes"
      subtitle="Comunicación directa con profesores, padres y administración."
      actions={
        <button onClick={() => setNewOpen(true)} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90">
          <Plus className="h-4 w-4" /> Nuevo
        </button>
      }
    >
      <div className="grid h-[60vh] gap-0 overflow-hidden rounded-xl border border-border bg-card md:grid-cols-[300px,1fr]">
        <div className="overflow-y-auto border-b border-border md:border-b-0 md:border-r">
          {threads.length === 0 && <div className="p-4 text-sm text-muted-foreground">Sin conversaciones todavía.</div>}
          {threads.map((t: any) => (
            <button key={t.thread_id} onClick={() => setActive({ thread_id: t.thread_id, other_id: t.other_id, other_name: t.other_name })}
              className={`block w-full border-b border-border px-4 py-3 text-left last:border-b-0 hover:bg-muted ${active?.thread_id === t.thread_id ? "bg-muted" : ""}`}>
              <div className="flex items-center justify-between">
                <div className="font-medium">{t.other_name}</div>
                {t.unread && <span className="h-2 w-2 rounded-full bg-primary" />}
              </div>
              <div className="line-clamp-1 text-xs text-muted-foreground">{t.last_body}</div>
            </button>
          ))}
        </div>
        <div className="flex min-h-0 flex-col">
          {!active ? (
            <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Selecciona o inicia una conversación.</div>
          ) : (
            <>
              <div className="border-b border-border px-4 py-3 font-medium">{active.other_name}</div>
              <div className="flex-1 space-y-2 overflow-y-auto p-4">
                {messages.map((m: any) => {
                  const mine = m.sender_id === user?.id;
                  return (
                    <div key={m.id} className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${mine ? "ml-auto bg-primary text-primary-foreground" : "bg-muted"}`}>
                      {m.body}
                    </div>
                  );
                })}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); if (draft.trim()) send.mutate(); }}
                className="flex gap-2 border-t border-border p-3">
                <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Escribe un mensaje…"
                  className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm" />
                <button disabled={!draft.trim() || send.isPending} className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground hover:opacity-90 disabled:opacity-60">
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {newOpen && (
        <NewThreadDialog
          onClose={() => setNewOpen(false)}
          onCreated={(tid, other_id, other_name) => { setActive({ thread_id: tid, other_id, other_name }); setNewOpen(false); qc.invalidateQueries({ queryKey: ["threads"] }); }}
          fnDir={fnDir}
          fnSend={fnSend}
        />
      )}
    </AppShell>
  );
}

function NewThreadDialog({ onClose, onCreated, fnDir, fnSend }: {
  onClose: () => void;
  onCreated: (tid: string, other_id: string, other_name: string) => void;
  fnDir: any; fnSend: any;
}) {
  const { data: dir = [] } = useQuery({ queryKey: ["directory"], queryFn: () => fnDir() });
  const [to, setTo] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-card p-5 shadow-lg" onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-3 font-display text-lg font-semibold">Nueva conversación</h3>
        <label className="mb-3 block">
          <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Destinatario</span>
          <select value={to} onChange={(e) => setTo(e.target.value)} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
            <option value="">—</option>
            {dir.map((p: any) => <option key={p.id} value={p.id}>{p.full_name}{p.roles?.length ? ` (${p.roles.join(", ")})` : ""}</option>)}
          </select>
        </label>
        <label className="mb-3 block">
          <span className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">Mensaje</span>
          <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
        </label>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="rounded-md border border-border px-3 py-1.5 text-sm">Cancelar</button>
          <button disabled={!to || !body.trim() || busy}
            onClick={async () => {
              setBusy(true);
              try {
                const res = await fnSend({ data: { recipient_id: to, body } });
                const name = dir.find((p: any) => p.id === to)?.full_name ?? "Usuario";
                onCreated(res.thread_id, to, name);
              } catch (e: any) { toast.error(e.message); }
              setBusy(false);
            }}
            className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:opacity-90 disabled:opacity-60">
            Enviar
          </button>
        </div>
      </div>
    </div>
  );
}
