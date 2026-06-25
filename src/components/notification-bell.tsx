import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Bell, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  listMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getMyNotificationPreferences,
} from "@/lib/notifications.functions";
import { useAuth } from "@/hooks/use-auth";

function inQuietHours(start: number | null | undefined, end: number | null | undefined) {
  if (start == null || end == null) return false;
  const h = new Date().getHours();
  if (start === end) return false;
  return start < end ? h >= start && h < end : h >= start || h < end;
}

export function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const fnList = useServerFn(listMyNotifications);
  const fnRead = useServerFn(markNotificationRead);
  const fnReadAll = useServerFn(markAllNotificationsRead);

  const { data: items = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => fnList(),
    enabled: !!user,
    refetchInterval: 60000,
  });

  const fnPrefs = useServerFn(getMyNotificationPreferences);
  const { data: prefs } = useQuery({
    queryKey: ["notification-prefs"],
    queryFn: () => fnPrefs(),
    enabled: !!user,
  });

  // Ask browser permission once when push is enabled.
  useEffect(() => {
    if (!user || !prefs?.push_enabled) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }, [user, prefs?.push_enabled]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`notif-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          qc.invalidateQueries({ queryKey: ["notifications"] });
          // Browser push notification
          const n: any = payload.new;
          const canPush =
            prefs?.push_enabled !== false &&
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted" &&
            !inQuietHours(prefs?.quiet_hours_start as any, prefs?.quiet_hours_end as any);
          if (canPush) {
            try {
              const notif = new Notification(n.title ?? "Nueva notificación", {
                body: n.body ?? "",
                tag: n.id,
                icon: "/favicon.ico",
              });
              if (n.link) {
                notif.onclick = () => {
                  window.focus();
                  window.location.href = n.link;
                };
              }
            } catch {
              /* noop */
            }
          }
        },
      )
      .subscribe();
        () => qc.invalidateQueries({ queryKey: ["notifications"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, qc]);

  const unread = items.filter((n: any) => !n.read_at).length;

  async function handleClick(id: string) {
    await fnRead({ data: { id } });
    qc.invalidateQueries({ queryKey: ["notifications"] });
  }
  async function handleAll() {
    await fnReadAll();
    qc.invalidateQueries({ queryKey: ["notifications"] });
  }

  if (!user) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative inline-flex items-center justify-center rounded-md border border-border px-2.5 py-1.5 text-sm hover:bg-muted"
        aria-label="Notificaciones"
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-lg border border-border bg-card shadow-lg sm:w-96">
            <div className="flex items-center justify-between border-b border-border/60 px-4 py-2">
              <span className="font-display text-sm font-semibold">Notificaciones</span>
              {unread > 0 && (
                <button onClick={handleAll} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  <Check className="h-3 w-3" /> Marcar todas
                </button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto">
              {items.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">Sin notificaciones</div>
              )}
              {items.map((n: any) => {
                const content = (
                  <div
                    className={`flex flex-col gap-1 border-b border-border/40 px-4 py-3 text-left text-sm transition hover:bg-muted/50 ${
                      n.read_at ? "opacity-70" : "bg-primary/5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium">{n.title}</span>
                      {!n.read_at && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                    </div>
                    {n.body && <span className="text-xs text-muted-foreground">{n.body}</span>}
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {new Date(n.created_at).toLocaleString()}
                    </span>
                  </div>
                );
                if (n.link) {
                  return (
                    <Link
                      key={n.id}
                      to={n.link as any}
                      onClick={() => {
                        handleClick(n.id);
                        setOpen(false);
                      }}
                      className="block"
                    >
                      {content}
                    </Link>
                  );
                }
                return (
                  <button key={n.id} onClick={() => handleClick(n.id)} className="block w-full">
                    {content}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
