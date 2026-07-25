import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/email/process")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apikey = request.headers.get("apikey") ?? "";
        const expected = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
        const a = Buffer.from(apikey);
        const b = Buffer.from(expected);
        if (!expected || a.length !== b.length) {
          return new Response("unauthorized", { status: 401 });
        }
        const { timingSafeEqual } = await import("crypto");
        if (!timingSafeEqual(a, b)) {
          return new Response("unauthorized", { status: 401 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { sendViaResend, defaultFromForTenant } = await import("@/lib/email/send.server");

        const nowIso = new Date().toISOString();
        const { data: rows, error } = await supabaseAdmin
          .from("email_queue")
          .select("*")
          .is("sent_at", null)
          .lte("scheduled_for", nowIso)
          .lt("attempts", 5)
          .order("scheduled_for", { ascending: true })
          .limit(25);
        if (error) return new Response(error.message, { status: 500 });

        let sent = 0, failed = 0;
        for (const row of rows ?? []) {
          try {
            const { data: t } = row.tenant_id
              ? await supabaseAdmin.from("tenants").select("name").eq("id", row.tenant_id).maybeSingle()
              : { data: null };
            const from = defaultFromForTenant(t?.name);
            const r = await sendViaResend({ to: row.to_email, from, subject: row.subject, html: row.html });
            await supabaseAdmin.from("email_queue").update({
              sent_at: new Date().toISOString(), attempts: (row.attempts ?? 0) + 1, error: null,
            }).eq("id", row.id);
            await supabaseAdmin.from("email_log").insert({
              tenant_id: row.tenant_id, user_id: row.user_id, to_email: row.to_email,
              kind: row.kind, subject: row.subject, provider_id: (r as any)?.id ?? null, status: "sent",
            });
            sent++;
          } catch (e: any) {
            failed++;
            await supabaseAdmin.from("email_queue").update({
              attempts: (row.attempts ?? 0) + 1, error: String(e?.message ?? e),
            }).eq("id", row.id);
            await supabaseAdmin.from("email_log").insert({
              tenant_id: row.tenant_id, user_id: row.user_id, to_email: row.to_email,
              kind: row.kind, subject: row.subject, status: "error", error: String(e?.message ?? e),
            });
          }
        }
        return new Response(JSON.stringify({ sent, failed, picked: rows?.length ?? 0 }), {
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
