import { useState, useEffect } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { listPublicTenants } from "@/lib/tenant.functions";
import { useTenant } from "@/lib/tenant-context";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Eye } from "lucide-react";

function isPreviewHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return (
    host === "localhost" ||
    host.endsWith(".lovable.app") ||
    host.endsWith(".lovable.dev")
  );
}

export function TenantPreviewSelector() {
  const [enabled, setEnabled] = useState(false);
  const navigate = useNavigate({ from: "/" });
  const search = useSearch({ from: "__root__" });
  const { tenant } = useTenant();
  const currentSlug = tenant?.slug ?? "demo";

  useEffect(() => {
    setEnabled(isPreviewHost());
  }, []);

  const { data: tenants = [], isLoading } = useQuery({
    queryKey: ["public-tenants"],
    queryFn: () => listPublicTenants({ data: undefined }),
    enabled,
    staleTime: 60_000,
  });

  if (!enabled) return null;

  const handleChange = (slug: string) => {
    if (slug === currentSlug) return;
    // Actualizar query param y forzar recarga para que __root__ loader vuelva a cargar tenant
    navigate({
      search: (prev: Record<string, unknown>) => ({ ...prev, tenant: slug }),
    });
    // Invalidar localStorage para consistencia
    try {
      localStorage.setItem("preview_tenant", slug);
    } catch {}
    // Recargar para que el loader de __root__ se ejecute con el nuevo tenant
    window.location.reload();
  };

  return (
    <div className="inline-flex items-center gap-2 rounded-md border border-amber-300/60 bg-amber-50/80 px-2 py-1 text-xs dark:border-amber-500/30 dark:bg-amber-950/40">
      <Eye className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
      <span className="hidden font-medium text-amber-700 dark:text-amber-300 sm:inline">
        Preview tenant:
      </span>
      <Select value={currentSlug} onValueChange={handleChange} disabled={isLoading}>
        <SelectTrigger className="h-7 min-w-[8rem] border-amber-300/60 bg-white/70 text-xs dark:border-amber-500/30 dark:bg-black/30">
          <SelectValue placeholder="Seleccionar…" />
        </SelectTrigger>
        <SelectContent>
          {tenants.map((t: { slug: string; name: string }) => (
            <SelectItem key={t.slug} value={t.slug} className="text-xs">
              {t.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
