# Fase 1 — NCF/e-CF opcional + emails transaccionales con Resend

## 1) Comprobantes fiscales (NCF/e-CF)

### Migración

- **`tenants`** — nuevas columnas:
  - `ncf_enabled boolean not null default false`
  - `rnc text` (RNC de la razón social)
  - `fiscal_name text` (razón social fiscal, puede diferir del nombre comercial)
- **`ncf_sequences`** — nueva tabla:
  - `id`, `tenant_id`, `ncf_type text` (`B01`, `B02`, `B14`, `B15`, `E31`, `E32`, `E44`, `E45`)
  - `prefix text` (normalmente igual al tipo)
  - `range_from int`, `range_to int`, `next_sequence int` (siguiente número a emitir)
  - `expires_on date` (fecha de vencimiento DGII)
  - `alert_threshold int default 50` (umbral para alerta de bajo stock)
  - `is_active boolean default true`
  - timestamps + índice único parcial: **un solo `ncf_type` activo por tenant**.
- **`invoices`** — nuevas columnas: `ncf text`, `ncf_type text`, `ncf_sequence_id uuid`. Único parcial `(tenant_id, ncf) where ncf is not null`.
- **Función atómica** `public.next_ncf(_tenant uuid, _type text) returns table(ncf text, sequence_id uuid, ncf_type text)`:
  - `SECURITY DEFINER`, `SET search_path = public`.
  - `SELECT ... FOR UPDATE` sobre la secuencia activa; valida `expires_on >= today` y `next_sequence <= range_to`.
  - Incrementa `next_sequence` y devuelve el NCF formateado (`prefix` + 8 dígitos con zero-pad).
  - `raise exception` con mensajes claros si está agotada/vencida.
- **RLS y GRANTs**:
  - `ncf_sequences`: SELECT/INSERT/UPDATE/DELETE solo para admin del mismo tenant vía `has_role(auth.uid(), tenant_id, 'admin')`. `GRANT` a `authenticated` y `service_role`.
  - `next_ncf`: `GRANT EXECUTE` solo a `service_role` (se invoca vía `supabaseAdmin` desde `createInvoice`; revocar de `PUBLIC` y `authenticated`).

### Server functions

- **Nuevo** `src/lib/ncf.functions.ts` (protegidas con `requireSupabaseAuth` + verificación de rol admin):
  - `getFiscalConfig()` — devuelve `ncf_enabled`, `rnc`, `fiscal_name`.
  - `updateFiscalConfig({ ncf_enabled, rnc, fiscal_name })`.
  - `listNcfSequences()` — devuelve secuencias con `remaining`, `is_expired`, `is_low` derivados.
  - `upsertNcfSequence({ id?, ncf_type, prefix, range_from, range_to, next_sequence?, expires_on, alert_threshold?, is_active })`.
  - `deactivateNcfSequence({ id })`.
- **Modificaciones** en `src/lib/finance.functions.ts`:
  - `createInvoice`: input `ncf_type?` opcional (default `B02`). Tras insertar factura + ítems, si `tenants.ncf_enabled = true`, invocar `supabaseAdmin.rpc('next_ncf', { _tenant, _type })` y hacer `UPDATE invoices SET ncf, ncf_type, ncf_sequence_id`. Si falla → cancelar la factura recién creada (rollback lógico) y propagar el error legible. Si `ncf_enabled = false`, sigue como hoy.
  - `getInvoice`: incluye NCF y datos fiscales del tenant (para vista + PDF).
  - `listInvoices`: incluye columna `ncf`.

### UI

- `src/routes/admin_.finanzas.tsx`: nueva pestaña **"Configuración fiscal (NCF)"**:
  - Toggle `ncf_enabled`, campos RNC y razón social.
  - Tabla de secuencias con badges: `Activa`, `Bajo stock` (cuando `remaining <= alert_threshold`), `Vencida`, `Agotada`.
  - Formulario alta/edición/desactivar.
  - Banner de aviso arriba si alguna secuencia activa está por agotarse o vencerse.
  - Columna **NCF** en la lista de facturas.
- `src/routes/admin_.finanzas.$invoiceId.tsx`: bloque destacado con NCF/tipo y botón **Descargar PDF**.
- **Nuevo** `src/lib/invoice-pdf.ts` con jsPDF: encabezado con razón social, RNC, NCF, tipo, número interno, ítems, subtotal/total, notas.

## 2) Emails transaccionales con Resend

### Arquitectura: cola + cron (no envío inline)

Razones para encolar y no enviar desde el `createInvoice`/`setGrade`/etc.:
- Respetar `quiet_hours_start/end` difiriendo el envío sin bloquear la operación de negocio.
- Dedupe fuerte por `idempotency_key` (evita duplicados en reintentos de UI).
- Reintentos con backoff si Resend está caído; el fallo del email no revierte la operación.

### Migración

- **`email_queue`**:
  - `id`, `tenant_id`, `user_id`, `to_email text`, `kind text` (`academic|finance|communication|wellbeing`)
  - `subject text`, `html text`
  - `idempotency_key text unique`
  - `scheduled_for timestamptz` (para diferir por quiet hours)
  - `attempts int default 0`, `error text`, `sent_at timestamptz`
  - `created_at`
- **`email_log`** (auditoría append-only):
  - `id`, `tenant_id`, `user_id`, `to_email`, `kind`, `subject`
  - `provider_id text` (id devuelto por Resend), `status text` (`sent|error|skipped_preferences`), `error text`, `created_at`
- **RLS**: SELECT para admin del tenant; INSERT/UPDATE solo `service_role`. GRANTs correspondientes. Ambas tablas denyean INSERT/UPDATE/DELETE a `authenticated`.

### Helpers server-only (`src/lib/email/`, todos `.server.ts`)

- `send.server.ts`:
  - `enqueueEmailForUser({ tenantId, userId, kind, subject, html, idempotencyKey })`:
    1. Lee `notification_preferences` del usuario. Si `email_enabled=false` o `kind ∉ email_kinds` → escribe `email_log.status='skipped_preferences'` y retorna.
    2. Calcula `scheduled_for` respetando `quiet_hours_start/end` (mueve al final del rango si cae dentro).
    3. `INSERT ... ON CONFLICT (idempotency_key) DO NOTHING`.
  - `sendViaResend({ to, from, subject, html })` — POST a `https://api.resend.com/emails` con `Authorization: Bearer ${RESEND_API_KEY}`. Devuelve `{ id }`.
  - `defaultFromForTenant(tenantName)` — construye el From con `RESEND_FROM_DOMAIN` (default `notify.classcenterdr.com`).
- `templates.server.ts`: plantillas HTML responsivas en español con branding del tenant (nombre, `logo_url`, `primary_color`). Una por tipo:
  - `invoiceIssued(tenant, invoice)` — número, NCF si existe, total, vencimiento, enlace a `/mis-finanzas`.
  - `paymentRecorded(tenant, payment, invoice)` — monto, factura, enlace.
  - `gradePublished(tenant, subject, assignmentTitle, score)` — sin comentarios del profesor por privacidad, con enlace al detalle.
  - `announcement(tenant, announcement)` — título + resumen + enlace.
  - `newMessage(tenant, senderName)` — **solo aviso**, sin cuerpo del mensaje (fuerza login).
  - `wellbeingUpdate(tenant)` — **mensaje genérico**, jamás incluye datos clínicos, motivo, ni contenido cifrado; solo "hay una actualización en tu proceso, revisa la app".
- `triggers.server.ts`: `enqueueInvoiceEmail`, `enqueuePaymentEmail`, `enqueueGradeEmail`, `enqueueAnnouncementEmails` (fan-out por `audience_roles`), `enqueueMessageEmail`, `enqueueWellbeingEmail`. Cargan datos vía `supabaseAdmin`, arman `templateData` y llaman `enqueueEmailForUser`.

### Enganches en server functions existentes

Todos envueltos en `try/catch` con `console.error` — un fallo de email nunca rompe la operación de negocio:

- `createInvoice`, `recordPayment` en `finance.functions.ts`.
- `setGrade`, `sendMessage` en `academic.functions.ts`.
- `createMassAnnouncement` en `admin-extras.functions.ts` (fan-out según `audience_roles`).
- `respondTeacherReferral` en `teacher-referrals.functions.ts` — aviso genérico sin datos clínicos.

### Cron y endpoint

- Ruta pública **`src/routes/api/public/email/process.ts`** (server route, no server function):
  - `POST`, autenticación por header `apikey` = `SUPABASE_PUBLISHABLE_KEY` con `timingSafeEqual`.
  - Toma hasta 25 filas pendientes con `scheduled_for <= now()` y `attempts < 5`, envía vía Resend, marca `sent_at` o incrementa `attempts` + `error`, escribe `email_log`.
  - Devuelve `{ picked, sent, failed }`.
- `pg_cron` cada minuto → `net.http_post` a `https://project--{id}.lovable.app/api/public/email/process` con `apikey` = publishable key. Sin secreto custom nuevo (usamos el patrón canónico de Lovable).

### Secretos necesarios

- **`RESEND_API_KEY`** — el usuario lo añade en Project Settings → Secrets. Sin él, la cola marca `failed` con mensaje claro (los correos quedan en `email_queue` y `email_log` para diagnóstico, no se pierden).
- **`RESEND_FROM_DOMAIN`** (opcional) — dominio del From. Default `notify.classcenterdr.com`. Requiere verificar SPF/DKIM/DMARC en Resend.

## Orden de ejecución sugerido

1. Migración: campos fiscales en `tenants`, `ncf_sequences`, columnas NCF en `invoices`, función `next_ncf`, `email_queue`, `email_log`, RLS/GRANTs.
2. `ncf.functions.ts` + integración en `createInvoice`/`getInvoice`/`listInvoices`.
3. UI de configuración fiscal + columna NCF en listado + PDF de factura.
4. Helpers de email (`send.server.ts`, `templates.server.ts`, `triggers.server.ts`).
5. Enganches en las server functions de negocio.
6. Ruta pública `/api/public/email/process` + programación de `pg_cron`.
7. Instrucciones al usuario: añadir `RESEND_API_KEY` y verificar dominio en Resend.

## Fuera de alcance (Fase 2+)

- Pasarela de pago (excluida a propósito).
- Firma XML y transmisión real a la DGII de e-CF (aquí solo asignación y control de secuencias, no envío al portal DGII).
- Notas de crédito con NCF de referencia.
- Editor visual/WYSIWYG de plantillas de email.
- Webhook de Resend para bounces/complaints (se puede añadir después alimentando una tabla `email_suppressions`).
