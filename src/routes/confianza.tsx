import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useTenant } from "@/lib/tenant-context";
import { ShieldCheck, Lock, Database, UserCheck, Mail, FileText, Server, Cookie } from "lucide-react";

export const Route = createFileRoute("/confianza")({
  head: () => ({
    meta: [
      { title: "Confianza y privacidad — Class Center" },
      { name: "description", content: "Cómo Class Center protege los datos de la comunidad educativa: controles de acceso, cifrado, hospedaje, retención y contacto de seguridad." },
      { property: "og:title", content: "Confianza y privacidad — Class Center" },
      { property: "og:description", content: "Controles de seguridad, privacidad y manejo de datos en Class Center." },
      { property: "og:url", content: "https://classcenterdr.com/confianza" },
    ],
    links: [{ rel: "canonical", href: "https://classcenterdr.com/confianza" }],
  }),
  component: Page,
});

function Page() {
  const { tenant } = useTenant();
  const owner = tenant?.name ?? "el centro educativo";
  const contact = tenant?.contact_email;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <section className="border-b border-border/60 bg-secondary/40">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <div className="text-xs uppercase tracking-[0.18em] text-accent-foreground">Confianza</div>
          <h1 className="mt-2 font-display text-4xl font-semibold leading-tight sm:text-5xl">
            Seguridad y privacidad
          </h1>
          <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
            Esta página es mantenida por {owner} para responder preguntas comunes sobre cómo
            protegemos los datos de estudiantes, familias y personal en la plataforma Class Center.
            No constituye una certificación independiente y describe únicamente los controles
            actualmente habilitados.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
        <Block icon={UserCheck} title="Acceso y autenticación">
          <p>El acceso al portal requiere usuario y contraseña. Cada cuenta está asociada a un rol
          (administración, docente, estudiante o familia) y a un único centro educativo. Las sesiones
          se gestionan con tokens firmados y caducan automáticamente.</p>
        </Block>

        <Block icon={ShieldCheck} title="Modelo de aislamiento por centro">
          <p>Cada centro educativo opera dentro de su propio espacio lógico (multi-tenant). Las
          reglas de acceso a la base de datos garantizan que los datos de un centro no son visibles
          para usuarios de otro centro, incluso si comparten infraestructura.</p>
        </Block>

        <Block icon={Lock} title="Cifrado en tránsito y en reposo">
          <p>Todas las comunicaciones entre el navegador y nuestros servidores se realizan sobre
          HTTPS/TLS. Los datos almacenados en la base de datos administrada y en el almacenamiento
          de archivos quedan cifrados en reposo por el proveedor de infraestructura.</p>
        </Block>

        <Block icon={Server} title="Hospedaje e infraestructura">
          <p>Class Center se ejecuta sobre infraestructura administrada en la nube con redundancia,
          respaldos automáticos y monitoreo continuo. No alojamos servidores propios ni mantenemos
          copias locales de los datos.</p>
        </Block>

        <Block icon={Database} title="Datos que recopilamos">
          <p>Recopilamos únicamente los datos necesarios para la gestión académica y administrativa
          del centro: información de matrícula, calificaciones, asistencia, comunicaciones internas,
          datos financieros del centro y, cuando aplica, registros de bienestar estudiantil. No
          vendemos ni compartimos datos personales con terceros con fines publicitarios.</p>
        </Block>

        <Block icon={FileText} title="Retención y eliminación">
          <p>Los datos académicos se conservan mientras el centro mantenga activa su cuenta y según
          los requisitos legales aplicables. Las solicitudes de eliminación o exportación de datos
          personales pueden dirigirse al administrador del centro o al contacto que aparece más
          abajo.</p>
        </Block>

        <Block icon={Cookie} title="Cookies y analítica">
          <p>Usamos cookies estrictamente necesarias para mantener la sesión iniciada y guardar
          preferencias básicas de la interfaz. No usamos cookies de terceros con fines publicitarios.</p>
        </Block>

        <Block icon={Mail} title="Contacto de seguridad">
          <p>
            Si identificas un posible problema de seguridad o privacidad, por favor escríbenos a{" "}
            {contact ? (
              <a href={`mailto:${contact}`} className="font-medium text-primary underline-offset-4 hover:underline">
                {contact}
              </a>
            ) : (
              "la dirección de contacto del centro"
            )}
            . Atendemos los reportes con prioridad y agradecemos la divulgación responsable.
          </p>
        </Block>

        <p className="pt-4 text-xs text-muted-foreground">
          Última actualización: {new Date().toLocaleDateString("es-DO", { year: "numeric", month: "long" })}.
        </p>
      </section>

      <SiteFooter />
    </div>
  );
}

function Block({ icon: Icon, title, children }: { icon: typeof ShieldCheck; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <h2 className="font-display text-xl font-semibold">{title}</h2>
      </div>
      <div className="mt-3 space-y-2 text-sm leading-relaxed text-foreground/80">{children}</div>
    </div>
  );
}
