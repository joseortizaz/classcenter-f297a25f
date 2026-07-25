import { createFileRoute } from "@tanstack/react-router";

async function sha256Hex(input: string): Promise<string> {
  const buf = await (globalThis.crypto as Crypto).subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function icsEscape(s: string): string {
  return (s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

function toIcsDateUtc(d: string, allDay = false): string {
  const dt = new Date(d);
  if (allDay) {
    const y = dt.getUTCFullYear(); const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const day = String(dt.getUTCDate()).padStart(2, "0");
    return `${y}${m}${day}`;
  }
  return dt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export const Route = createFileRoute("/api/public/calendar/$slug.ics")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const url = new URL(request.url);
        const token = url.searchParams.get("token") || "";
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: tenant } = await supabaseAdmin
          .from("tenants").select("id, name").eq("slug", params.slug).maybeSingle();
        if (!tenant) return new Response("Not found", { status: 404 });

        let includePersonal: { userId: string } | null = null;
        if (token) {
          const h = await sha256Hex(token);
          const { data: tk } = await supabaseAdmin
            .from("calendar_subscription_tokens")
            .select("user_id, tenant_id, revoked_at")
            .eq("token_hash", h).maybeSingle();
          if (tk && !tk.revoked_at && tk.tenant_id === tenant.id) {
            includePersonal = { userId: tk.user_id };
          }
        }

        const [inst, events] = await Promise.all([
          supabaseAdmin.from("institutional_calendar")
            .select("id,title,description,starts_at,ends_at,all_day,location,category")
            .eq("tenant_id", tenant.id),
          supabaseAdmin.from("tenant_events")
            .select("id,title,description,starts_at,ends_at,location")
            .eq("tenant_id", tenant.id).eq("is_published", true),
        ]);

        let assignments: any[] = [];
        if (includePersonal) {
          const { data: enr } = await supabaseAdmin.from("enrollments")
            .select("class_id").eq("student_id", includePersonal.userId);
          const classIds = (enr ?? []).map((e: any) => e.class_id);
          if (classIds.length) {
            const { data: a } = await supabaseAdmin.from("assignments")
              .select("id,title,description,due_date,class_id").in("class_id", classIds);
            assignments = a ?? [];
          }
        }

        const lines: string[] = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//Class Center//Calendario//ES",
          "CALSCALE:GREGORIAN",
          `X-WR-CALNAME:${icsEscape(tenant.name)}`,
        ];

        const push = (uid: string, title: string, desc: string | null, starts: string, ends: string | null, allDay: boolean, loc: string | null) => {
          lines.push("BEGIN:VEVENT");
          lines.push(`UID:${uid}@classcenterdr.com`);
          lines.push(`DTSTAMP:${toIcsDateUtc(new Date().toISOString())}`);
          if (allDay) {
            lines.push(`DTSTART;VALUE=DATE:${toIcsDateUtc(starts, true)}`);
            if (ends) lines.push(`DTEND;VALUE=DATE:${toIcsDateUtc(ends, true)}`);
          } else {
            lines.push(`DTSTART:${toIcsDateUtc(starts)}`);
            if (ends) lines.push(`DTEND:${toIcsDateUtc(ends)}`);
          }
          lines.push(`SUMMARY:${icsEscape(title)}`);
          if (desc) lines.push(`DESCRIPTION:${icsEscape(desc)}`);
          if (loc) lines.push(`LOCATION:${icsEscape(loc)}`);
          lines.push("END:VEVENT");
        };

        (inst.data ?? []).forEach((e: any) =>
          push(`inst-${e.id}`, e.title, e.description ?? e.category, e.starts_at, e.ends_at, !!e.all_day, e.location));
        (events.data ?? []).forEach((e: any) =>
          push(`evt-${e.id}`, e.title, e.description, e.starts_at, e.ends_at, false, e.location));
        assignments.forEach((a: any) =>
          push(`task-${a.id}`, `Tarea: ${a.title}`, a.description, a.due_date, null, true, null));

        lines.push("END:VCALENDAR");

        return new Response(lines.join("\r\n"), {
          status: 200,
          headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Cache-Control": "no-cache, private",
          },
        });
      },
    },
  },
});
