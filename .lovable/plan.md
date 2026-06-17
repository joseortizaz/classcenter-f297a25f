
# Class Center — MVP (Fase 1)

Plataforma SaaS multi-tenant para gestión de centros educativos en RD. Esta primera entrega cubre **el sitio público de cada colegio + autenticación**, dejando lista la base multi-tenant y RBAC para construir luego los paneles (académico, profesores, admin, bienestar psicológico).

## Alcance de esta fase

### 1. Sitio público (Landing por colegio)
Renderizado según el tenant (colegio) detectado por subdominio. Páginas:
- **Inicio** — Hero con propuesta educativa, sección de noticias recientes y banner de avisos urgentes.
- **Admisiones** — Proceso de inscripción paso a paso, tabla de costos y formulario de contacto.
- **Institucional** — Historia, misión, visión, organigrama.
- **Oferta Académica** — Preescolar / Primaria / Secundaria + actividades extracurriculares.
- **Contacto / Login** — CTA al portal privado.

Cada página es una ruta separada en TanStack Start con su propio `head()` (title, description, OG tags) para SEO. El contenido se carga del tenant correspondiente.

### 2. Multi-tenant por subdominio
- Estructura `colegio.classcenter.app` (y un selector dev en `localhost`).
- Tabla `tenants` (colegios) + columna `tenant_id` en todas las tablas de datos.
- Resolver de tenant en root loader: lee el subdominio → busca tenant → expone por contexto.
- **Row Level Security**: cada policy de Postgres filtra por `tenant_id` del usuario autenticado, garantizando aislamiento total entre colegios.

### 3. Autenticación + RBAC base
- Email/password + Google (vía Lovable broker).
- Tablas: `profiles` (datos básicos del usuario) y `user_roles` con enum `app_role`:
  `super_admin`, `admin`, `psychologist`, `teacher`, `parent`, `student`.
- Función `has_role(uuid, app_role)` SECURITY DEFINER para usar en policies (evita recursión).
- Rutas protegidas bajo `_authenticated/` con dashboard placeholder por rol (estructura lista para llenar en fases siguientes).
- Reset de contraseña en `/reset-password`.

### 4. Diseño
Estética que diferencia del típico SaaS administrativo: tipografía editorial (Fraunces para títulos, Inter para texto), paleta cálida-institucional (azul profundo `#0F2A4A`, dorado suave `#C9A66B`, verde calma `#3F7D6B` reservado para el futuro módulo de bienestar), generoso espacio en blanco, fotografía real de estudiantes en hero. Acorde a la sobriedad esperada por un colegio dominicano serio.

## Lo que NO entra en esta fase (siguientes iteraciones)
- Paneles de estudiante/padre, profesor y administrador
- Aula virtual, calificaciones, asistencia
- Finanzas y pagos
- Mensajería interna
- **Módulo de Bienestar Psicológico** (ficha, bitácora, semáforo, derivaciones, firma digital, cifrado AES-256 de notas)
- Comunicados masivos / push notifications

Cada uno se planificará por separado al terminar este MVP.

---

## Detalles técnicos

**Stack**: TanStack Start (React 19 + Vite) + Tailwind v4 + Lovable Cloud (Postgres + Auth + Storage).

**Esquema de DB inicial**:
```
tenants(id, slug, name, logo_url, primary_color, contact_email, ...)
profiles(id → auth.users, tenant_id → tenants, full_name, avatar_url, ...)
user_roles(id, user_id, tenant_id, role app_role)  -- UNIQUE(user_id, tenant_id, role)
news(id, tenant_id, title, body, image_url, published_at)
announcements(id, tenant_id, title, body, urgency, expires_at)
academic_offerings(id, tenant_id, level, name, description, order)
admissions_info(tenant_id PK, process_md, costs_json, contact_email)
institutional(tenant_id PK, history_md, mission, vision, org_chart_url)
contact_requests(id, tenant_id, name, email, phone, message, created_at)
```
Todas con RLS habilitada. Lectura pública (`TO anon`) solo para `tenants`, `news`, `announcements`, `academic_offerings`, `admissions_info`, `institutional`. Escritura: `admin` del mismo tenant.

**Resolución de tenant**: server fn `getTenantBySlug` (publishable client, sin auth) llamada desde el root loader; el slug viene de `host.split('.')[0]`.

**Seguridad preparatoria para el módulo psicológico futuro**: roles ya definidos (`psychologist`), patrón `has_role` listo, separación tenant_id estricta — todo el andamiaje de cifrado AES-256 a nivel columna y notas privadas se añadirá cuando construyamos ese módulo.

**Custom domain**: el subdominio `*.classcenter.app` requerirá wildcard DNS apuntando a Lovable; se documentará al publicar.
