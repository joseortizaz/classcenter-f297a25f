import "@fontsource/fraunces/400.css";
import "@fontsource/fraunces/500.css";
import "@fontsource/fraunces/600.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { getTenantBundle } from "@/lib/tenant.functions";
import { TenantContext, type TenantBundle } from "@/lib/tenant-context";
import { supabase } from "@/integrations/supabase/client";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-7xl font-semibold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página no encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          La página que buscas no existe o fue movida.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Esta página no cargó
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Algo salió mal. Puedes intentar recargar o volver al inicio.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Intentar de nuevo
          </button>
          <a href="/" className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent">
            Ir al inicio
          </a>
        </div>
      </div>
    </div>
  );
}

function slugFromHost(host: string): string {
  const normalizedHost = host.split(":")[0].toLowerCase();
  if (
    normalizedHost === "localhost" ||
    normalizedHost.endsWith(".lovable.app") ||
    normalizedHost.endsWith(".lovable.dev") ||
    normalizedHost === "classcenterdr.com" ||
    normalizedHost === "www.classcenterdr.com"
  ) {
    return "demo";
  }

  const mainDomain = ".classcenterdr.com";
  if (normalizedHost.endsWith(mainDomain)) {
    const subdomain = normalizedHost.slice(0, -mainDomain.length).replace(/^www\./, "");
    return subdomain.split(".")[0] || "demo";
  }

  return normalizedHost.split(".")[0] || "demo";
}

function getTenantSlug(search?: Record<string, unknown>): string | undefined {
  // 1. ?tenant=<slug> in URL (works in SSR via search arg, and in browser)
  const fromSearch = search?.tenant;
  if (typeof fromSearch === "string" && fromSearch.trim()) {
    const slug = fromSearch.trim();
    if (typeof window !== "undefined") {
      try { localStorage.setItem("preview_tenant", slug); } catch {}
    }
    return slug;
  }
  if (typeof window === "undefined") return undefined;
  // 2. Real subdomain should always win over preview overrides
  const hostSlug = slugFromHost(window.location.hostname);
  if (hostSlug !== "demo") return hostSlug;
  // 3. Persisted preview override
  try {
    const stored = localStorage.getItem("preview_tenant");
    if (stored) return stored;
  } catch {}
  return hostSlug;
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Class Center — Gestión de centros educativos" },
      { name: "description", content: "Plataforma integral de gestión escolar para centros educativos en la República Dominicana." },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Class Center" },
      { property: "og:title", content: "Class Center — Gestión de centros educativos" },
      { property: "og:description", content: "Plataforma integral de gestión escolar para centros educativos en la República Dominicana." },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Class Center — Gestión de centros educativos" },
      { name: "twitter:description", content: "Plataforma integral de gestión escolar para centros educativos en la República Dominicana." },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/fc7b84c3-d867-4996-8314-4058eae3f97b" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/fc7b84c3-d867-4996-8314-4058eae3f97b" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Class Center",
          url: "https://classcenterdr.com",
          description: "Plataforma integral de gestión escolar para centros educativos en la República Dominicana.",
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "Class Center",
          url: "https://classcenterdr.com",
        }),
      },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { tenant?: string } => ({
    tenant: typeof search.tenant === "string" ? (search.tenant as string) : undefined,
  }),
  beforeLoad: ({ search }) => ({ tenantSlug: getTenantSlug(search as Record<string, unknown>) }),
  loaderDeps: ({ search }) => ({ tenant: (search as { tenant?: string }).tenant }),
  loader: async ({ context, deps }) => {
    const slug = getTenantSlug({ tenant: deps.tenant });
    const bundle = await context.queryClient.ensureQueryData({
      queryKey: ["tenant", slug ?? "request-host"],
      queryFn: () => getTenantBundle({ data: { slug } }),
      staleTime: 60_000,
    });
    return bundle as TenantBundle;
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head><HeadContent /></head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const bundle = Route.useLoaderData();
  const router = useRouter();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        router.invalidate();
        if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [router, queryClient]);

  const tenant = (bundle as TenantBundle)?.tenant;
  const themeCss = tenant ? `:root{${tenant.primary_color ? `--primary:${tenant.primary_color};` : ""}${tenant.accent_color ? `--accent:${tenant.accent_color};` : ""}}` : "";

  return (
    <QueryClientProvider client={queryClient}>
      <TenantContext.Provider value={bundle as TenantBundle}>
        {themeCss && <style dangerouslySetInnerHTML={{ __html: themeCss }} />}
        <Outlet />
        <Toaster richColors position="top-right" />
      </TenantContext.Provider>
    </QueryClientProvider>
  );
}
