
# Personalización de Landing por Colegio

## Estado actual

Cada tenant ya personaliza automáticamente: nombre, tagline, logo, hero, colores (primario/acento), avisos, noticias, misión, contacto. Layout fijo y secciones fijas.

## Objetivo

- Mantener todo lo actual.
- Añadir **3 nuevas secciones** por colegio: galería de fotos, calendario de eventos, testimonios.
- Permitir **personalización de layout**: ordenar secciones, mostrar/ocultar, elegir variantes de fondo del hero.
- **Doble nivel de edición**: super admin configura la base; el admin del colegio edita contenido y layout desde su panel.

## Cambios de base de datos

Nuevas tablas (todas con `tenant_id`, RLS por tenant, `service_role` + `authenticated`):

1. `tenant_gallery` — imágenes
   - campos de dominio: `title`, `caption`, `image_url`, `sort_order`, `is_published`
2. `tenant_events` — calendario
   - campos: `title`, `description`, `starts_at`, `ends_at`, `location`, `category`, `is_published`
3. `tenant_testimonials` — testimonios
   - campos: `author_name`, `author_role` (padre/estudiante/egresado), `quote`, `avatar_url`, `is_published`, `sort_order`
4. `tenant_landing_layout` — config visual (1 fila por tenant)
   - campos: `sections_order` (jsonb array: `["hero","propuesta","avisos","galeria","eventos","noticias","testimonios","cta"]`), `sections_visible` (jsonb), `hero_variant` (`gradient` | `image` | `solid`), `cta_title`, `cta_body`, `cta_button_label`, `cta_button_url`

Reglas de acceso:
- Lectura pública (anon + authenticated) de las 4 tablas, filtrada a `is_published = true` donde aplique.
- Escritura: solo `admin` o `super_admin` del tenant (vía `has_role`).

Bucket de storage `tenant-landing` (público) para galería, testimonios y hero personalizado.

## Cambios backend (server functions)

En `src/lib/tenant.functions.ts`:
- Extender `getTenantBundle` para incluir `gallery`, `events` (próximos), `testimonials`, `layout`.
- Nuevas funciones autenticadas para admin del colegio:
  - `upsertLandingLayout`, `listGallery`/`createGalleryItem`/`updateGalleryItem`/`deleteGalleryItem`, mismas CRUD para `events` y `testimonials`.
  - Todas validan `has_role(authenticated, tenantId, 'admin')`.

## Cambios frontend

### Landing pública (`src/routes/index.tsx`)
Refactor a **renderizador de secciones** que lee `layout.sections_order` + `sections_visible` y monta cada bloque en orden. Nuevos componentes:
- `src/components/landing/section-gallery.tsx` — grid masonry con lightbox.
- `src/components/landing/section-events.tsx` — lista de próximos eventos con fecha destacada.
- `src/components/landing/section-testimonials.tsx` — carrusel/quotes.
- `src/components/landing/section-cta.tsx` — banner final configurable.
- Hero con variantes (`gradient` actual, `image` con `hero_image_url`, `solid` con color primario).

### Panel del colegio (`/admin/landing`, dentro de `_authenticated`)
- Pestañas: **Identidad** (nombre, logo, colores, hero) · **Layout** (drag-and-drop de orden + switches de visibilidad + variante de hero + CTA) · **Galería** · **Eventos** · **Testimonios** · **Institucional** (existente).
- Drag-and-drop con `@dnd-kit/core` (ya común en shadcn).
- Subida de imágenes al bucket `tenant-landing` con preview.

### Super admin
- Añadir en `/admin/inquilinos` un botón "Editar landing" que abre el mismo panel del colegio en su contexto (impersonar tenant para edición).

## Detalles técnicos

- Layout default: si no hay fila en `tenant_landing_layout`, usar orden y visibilidad por defecto.
- `getTenantBundle` queda público (anon) — sigue siendo SSR-safe para la landing.
- Los CRUDs van por `createServerFn` con `requireSupabaseAuth` + chequeo de rol en `has_role`.
- Tipos generados de Supabase se regeneran tras la migración; el frontend usa esos tipos.

## Entregable por fases (sugerido)

1. Migración + bucket + extender `getTenantBundle`.
2. Refactor de landing a secciones + render condicional + 3 secciones nuevas (leyendo datos).
3. Panel `/admin/landing` con todas las pestañas y CRUDs.
4. Acceso desde super admin a "Editar landing" de cualquier colegio.

¿Avanzo con las 4 fases en este orden, o prefieres empezar solo por la fase 1+2 (mostrar secciones nuevas en la landing) y dejar el CMS para un siguiente paso?
