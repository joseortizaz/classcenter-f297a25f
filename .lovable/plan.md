# Fase 1 — NCF/e-CF y emails transaccionales

> **Nota de estado:** gran parte de este plan ya quedó construida en un turno anterior (migración, server functions, UI, cron). Lo re-presento aquí completo para tu aprobación formal e incluyo dos ajustes menores respecto a lo ya construido (ver "Ajustes vs. build previo" al final).

## 1) Comprobantes fiscales (NCF/e-CF)

### Migración de base de datos

- **`tenants`** — nuevas columnas fiscales:
  - `ncf_enabled boolean default false`
  - `rnc text`
  - `fiscal_name text` (razón social)
- **`ncf_sequences`** — nueva tabla:
  - `id`, `tenant_id`
  - `ncf_type text` (`B01`, `B02`, `B14`, `B15`, `E31`, `E32`, `E44`, `E45`)
  - `prefix text` (normalmente igual a `ncf_type`)
  - `range_from int`, `range_to int`, `next_sequence int`
  - `expires_on date`
  - `low_stock_threshold int default 50`
  - `is_active boolean default true`
  - timestamps + índice único parcial: un `ncf_type` activo por tenant.
- **`invoices`** — nuevas columnas: `ncf text`, `ncf_type text`, `ncf_sequence_id uuid`. Único parcial `(tenant_id, ncf) where ncf is not null`.
- **Función atómica** `public.next_ncf(_tenant uuid, _type text)`:
  - `SECURITY DEFINER`, `SET search_path = public`.
  - `SELECT ... FOR UPDATE` sobre la secuencia activa; valida `expires_on >= today` y `next_sequence <= range_to`.
  - Incrementa `next_sequence` y devuelve NCF formateado (`prefix` + 8 dígitos con zero-pad).
  - `raise exception` con mensajes claros si está agotada/vencida.
- **RLS y GRANTs**:
  - `ncf_sequences`: SELECT/INSERT/UPDATE/DELETE solo para `admin` del mismo tenant vía `has_role(auth.uid(), tenant_id, 'admin')`. `GRANT` a `authenticated` y `service_role`.
  - `next_ncf`: `GRANT EXECUTE` solo a `service_role` (se invoca vía `supabaseAdmin` desde `createInvoice`).

### Server functions

- **Nuevo** `src/lib/ncf.functions.ts`:
  - `getFiscalConfig()` — admin: `ncf_enabled`, `rnc`, `fiscal_name`.
  - `updateFiscalConfig({ ncf_enabled, rnc, fiscal_name })`.
  - `listNcfSequences()` — devuelve secuencias con `remaining`, `is_expired`, `is_low` derivados.
  - `upsertNcfSequence({ id?, ncf_type, prefix, range_from, range_to, next_sequence?, expires_on, low_stock_threshold?, is_active })`.
  - `deactivateNcfSequence({ id })`.
- **Modificaciones** en `src/lib/finance.functions.ts`:
  - `createInvoice`: tras insertar factura + ítems, si `tenants.ncf_enabled`, invocar `supabaseAdmin.rpc('next_ncf', { _tenant, _type })` (default `B02`, `ncf_type` opcional en el input schema). Actualiza la factura con `ncf`, `ncf_type`, `ncf_sequence_id`. Si falla → cancela la factura recién creada y propaga el error.
  - `getInvoice`: incluye NCF y datos fiscales del tenant para vista y PDF.
  - `listInvoices`: incluye `ncf`.

### UI

- `src/routes/admin_.finanzas.tsx`: nueva pestaña **"Configuración fiscal (NCF)"** con toggle `ncf_enabled`, campos RNC/razón social, tabla de secuencias con badges (`Activa`, `Bajo stock`, `Vencida`, `Agotada`) y formulario alta/edición/desactivar. Columna NCF en tablas de facturas.
- `src/routes/admin_.finanzas.$invoiceId.tsx`: bloque destacado con NCF y botón **Descargar PDF**.
- **Nuevo** `src/lib/invoice-pdf.ts` con jsPDF: razón social, RNC, NCF, tipo, ítems, totales, número interno.

## 2) Notificaciones por email con Resend

### Arquitectura: cola + cron

Encolar en BD y procesar cada minuto (no envío inline). Razones: respetar quiet hours difiriendo sin bloquear la operación de negocio, dedupe fuerte por `idempotency_key`, reintentos con backoff si Resend falla.

### Migración

- **`email_queue`**: `id`, `tenant_id`, `user_id`, `to_email`, `kind` (`academic|finance|communication|wellbeing`), `subject`, `html`, `idempotency_key text unique`, `not_before timestamptz`, `attempts int default 0`, `last_error text`, `sent_at timestamptz`, `created_at`.
- **`email_log`**: `id`, `tenant_id`, `user_id`, `to_email`, `kind`, `subject`, `provider_id text`, `status` (`sent|failed|skipped_preferences`), `error text`, `created_at`.
- RLS: SELECT para admin del tenant; INSERT/UPDATE solo `service_role`. GRANTs correspondientes.

### Helpers server-only

- `src/lib/email/send.server.ts`:
  - `enqueueEmailForUser({ tenantId, userId, kind, subject, html, idempotencyKey })`:
    1. Lee `notification_preferences`. Si `email_enabled=false` o `kind ∉ email_kinds` → log `skipped_preferences`.
    2. Calcula `not_before` respetando `quiet_hours_start/end` (siguiente hora fuera del rango).
    3. `INSERT ... ON CONFLICT (idempotency_key) DO NOTHING`.
  - `sendViaResend({ to, subject, html, from })` — POST a `https://api.resend.com/emails` con `Authorization: Bearer ${RESEND_API_KEY}`.
  - `processEmailQueue({ limit })` — toma pendientes con `not_before <= now()`, envía, marca `sent_at` o incrementa `attempts` (máx 5) con backoff exponencial, escribe `email_log`.
- `src/lib/email/templates.server.ts`: plantillas HTML responsivas en español con branding del tenant (name, logo_url, primary_color).
- `src/lib/email/triggers.server.ts`: `enqueueInvoiceEmail`, `enqueuePaymentEmail`, `enqueueGradeEmail`, `enqueueAnnouncementEmails` (fan-out por `audience_roles`), `enqueueMessageEmail`, `enqueueWellbeingEmail`. Cargan datos vía `supabaseAdmin`, arman `templateData` y llaman `enqueueEmailForUser`.

### Enganches en server functions existentes

Todos envueltos en `try/catch` con `console.error` para que un fallo de email nunca rompa la operación:

- `createInvoice`, `recordPayment` en `finance.functions.ts`.
- `setGrade`, `sendMessage` en `academic.functions.ts`.
- `createMassAnnouncement` en `admin-extras.functions.ts`.
- `respondTeacherReferral` en `teacher-referrals.functions.ts` — aviso genérico "hay una actualización en tu derivación", sin ningún dato clínico ni contenido cifrado.

### Cron y endpoint

- Ruta pública `src/routes/api/public/email/process.ts`:
  - `POST`, autenticación por header `apikey` = `SUPABASE_ANON_KEY` (comparación timing-safe).
  - Llama `processEmailQueue({ limit: 50 })`.
  - Devuelve `{ processed, sent, failed }`.
- `pg_cron` cada minuto contra `https://project--{id}.lovable.app/api/public/email/process` con `apikey` = anon key.

### Secretos

- `RESEND_API_KEY` — el usuario lo añade en Project Settings → Secrets. Sin él, la cola marca `failed` con mensaje claro (no se pierden).
- Opcional `RESEND_FROM_DOMAIN` (default `notify.classcenterdr.com`). Requiere verificar SPF/DKIM en Resend.

## Orden de ejecución

1. Migración: campos fiscales en `tenants`, `ncf_sequences`, columnas NCF en `invoices`, función `next_ncf`, `email_queue`, `email_log`, RLS/GRANTs.
2. `ncf.functions.ts` + integración en `createInvoice`/`getInvoice`/`listInvoices`.
3. UI de configuración fiscal y PDF de factura.
4. Helpers de email + plantillas + triggers.
5. Ruta pública `/api/public/email/process` y programación de `pg_cron`.
6. Instrucciones al usuario para añadir `RESEND_API_KEY` y verificar dominio en Resend.

## Ajustes vs. build previo

El código ya construido usa un `EMAIL_CRON_SECRET` custom (sincronizado con Vault). Al aprobar este plan lo migro al patrón canónico: `apikey: SUPABASE_ANON_KEY` en el header (sin secreto custom), actualizando la ruta pública y el `cron.schedule` correspondiente. Esto elimina un secreto y evita drift entre Vault y env vars.

## Fuera de alcance (Fase 2+)

- Pasarela de pago.
- Firma XML y transmisión real a la DGII de e-CF (aquí solo hay asignación y control de secuencias).
- Notas de crédito con NCF de referencia.
- Editor visual de plantillas.
