# Fase 1 — NCF/e-CF y emails transaccionales

## 1) Comprobantes fiscales (NCF/e-CF)

### Migración de base de datos

- **`tenants`** — nuevas columnas fiscales:
  - `ncf_enabled boolean default false`
  - `rnc text` (RNC del colegio)
  - `fiscal_name text` (razón social)
- **`ncf_sequences`** — nueva tabla, una fila por tipo activo por colegio:
  - `id`, `tenant_id`
  - `ncf_type text` (`B01`, `B02`, `B14`, `B15`, `E31`, `E32`, `E44`, `E45`…)
  - `prefix text` (normalmente igual a `ncf_type`)
  - `range_from int`, `range_to int`
  - `next_sequence int` (siguiente número a emitir)
  - `expires_on date` (vencimiento DGII)
  - `low_stock_threshold int default 50`
  - `is_active boolean default true`
  - `created_at`, `updated_at`
  - Índice único parcial: un `ncf_type` activo por tenant.
- **`invoices`** — nuevas columnas:
  - `ncf text` (nullable, único por tenant cuando no es null)
  - `ncf_type text`
  - `ncf_sequence_id uuid references ncf_sequences(id)`
- **Función atómica** `public.next_ncf(_tenant uuid, _type text) returns table(ncf text, sequence_id uuid, ncf_type text)`:
  - `SECURITY DEFINER`, `SET search_path = public`.
  - `SELECT ... FOR UPDATE` sobre la secuencia activa; valida `expires_on >= today`, `next_sequence <= range_to`.
  - Incrementa `next_sequence`, devuelve NCF formateado (`prefix + zero-pad(seq, 8)` p.ej. `B02` + 8 dígitos).
  - Lanza `raise exception` con mensajes claros si está agotada/vencida.
- **RLS y GRANTs**:
  - `ncf_sequences`: `SELECT/INSERT/UPDATE/DELETE` solo para `admin` del mismo tenant (`has_role(auth.uid(), tenant_id, 'admin')`). `GRANT` a `authenticated` y `service_role`.
  - `next_ncf`: `GRANT EXECUTE` solo a `service_role` (se llama vía `supabaseAdmin` desde `createInvoice`).

### Server functions (nuevas)

- `src/lib/ncf.functions.ts`:
  - `getFiscalConfig()` — devuelve `ncf_enabled`, `rnc`, `fiscal_name` del tenant actual (admin).
  - `updateFiscalConfig({ ncf_enabled, rnc, fiscal_name })` — admin.
  - `listNcfSequences()` — admin, con contadores derivados (`remaining = range_to - next_sequence + 1`, `is_expired`, `is_low`).
  - `upsertNcfSequence({ id?, ncf_type, prefix, range_from, range_to, next_sequence?, expires_on, low_stock_threshold?, is_active })`.
  - `deactivateNcfSequence({ id })`.

### Modificaciones a server functions existentes

- `src/lib/finance.functions.ts`:
  - En `createInvoice`: tras insertar la factura y sus ítems, si `tenants.ncf_enabled = true`, llamar `supabaseAdmin.rpc('next_ncf', { _tenant, _type })` con el tipo elegido (por ahora `B02` por defecto, dejando el `ncf_type` como parámetro opcional en el input schema para futuro). Actualizar la factura con `ncf`, `ncf_type`, `ncf_sequence_id`. Si `next_ncf` falla (agotada/vencida) → rollback lógico: se cancela la factura recién creada y se propaga el error para que el UI lo muestre.
  - `getInvoice`: incluir campos NCF y datos fiscales del tenant para la vista/PDF.
  - `listInvoices`: incluir `ncf`.

### UI

- `src/routes/admin_.finanzas.tsx`: nueva pestaña **"Configuración fiscal (NCF)"**:
  - Toggle `ncf_enabled` + campos `rnc`, `fiscal_name`.
  - Tabla de secuencias con badges: `Activa`, `Bajo stock` (cuando `remaining <= low_stock_threshold`), `Vencida`, `Agotada`.
  - Formulario para agregar/editar/desactivar secuencia (tipo desde selector con B01/B02/B14/B15/E31/E32/E44/E45).
  - Columna **NCF** en tablas de facturas.
- `src/routes/admin_.finanzas.$invoiceId.tsx`: bloque destacado con NCF + botón **Descargar PDF**.
- `src/lib/invoice-pdf.ts` (nuevo): PDF con jsPDF incluyendo razón social, RNC, NCF, tipo de NCF, ítems, totales, número interno.

## 2) Notificaciones por email con Resend

### Elección arquitectural

Cola en base de datos + cron minuto a minuto, no envío inline en el request. Motivos:
- Respetar quiet hours difiriendo el envío sin bloquear la operación que lo dispara.
- Dedupe fuerte por `idempotency_key`.
- Reintentos automáticos si Resend falla.
- Encolar es barato dentro de triggers como `setGrade` o `sendMessage`.

### Migración de base de datos

- **`email_queue`**:
  - `id`, `tenant_id`, `user_id`, `to_email`, `kind` (`academic|finance|communication|wellbeing`), `subject`, `html`, `idempotency_key text unique`, `not_before timestamptz` (para quiet hours), `attempts int default 0`, `last_error text`, `sent_at timestamptz`, `created_at`.
- **`email_log`**:
  - `id`, `tenant_id`, `user_id`, `to_email`, `kind`, `subject`, `provider_id text`, `status` (`sent|failed|skipped_preferences|skipped_suppressed`), `error text`, `created_at`.
- RLS: `SELECT` para admin del tenant; `service_role` acceso total. `INSERT` solo `service_role` (los triggers usan `supabaseAdmin`).

### Helpers server-only (`.server.ts`)

- `src/lib/email/send.server.ts`:
  - `enqueueEmailForUser({ tenantId, userId, kind, subject, html, idempotencyKey })`:
    1. Lee `notification_preferences`. Si `email_enabled = false` o `kind ∉ email_kinds` → log `skipped_preferences` y salir.
    2. Calcula `not_before` respetando `quiet_hours_start/end` (siguiente hora fuera del rango silencioso).
    3. `INSERT ... ON CONFLICT (idempotency_key) DO NOTHING` en `email_queue`.
  - `sendViaResend({ to, subject, html, from })` → POST a `https://api.resend.com/emails` con `Authorization: Bearer ${RESEND_API_KEY}`. Devuelve `provider_id` o error.
  - `processEmailQueue({ limit })` → toma filas con `sent_at is null and not_before <= now()`, envía, actualiza `sent_at` o incrementa `attempts` con backoff (máx 5), y escribe `email_log`.
- `src/lib/email/templates.server.ts`: plantillas HTML responsivas en español, una por evento; reciben `{ tenant: { name, logo_url, primary_color }, ...data, actionUrl }` y renderizan header con branding + CTA.
- `src/lib/email/triggers.server.ts`: funciones `enqueueInvoiceEmail`, `enqueuePaymentEmail`, `enqueueGradeEmail`, `enqueueAnnouncementEmails` (fan-out a lista de user_ids), `enqueueMessageEmail`, `enqueueWellbeingEmail`. Toman IDs, cargan datos vía `supabaseAdmin`, arman `templateData` y llaman `enqueueEmailForUser`.

### Enganches en server functions existentes

- `createInvoice` / `recordPayment` en `finance.functions.ts`.
- `setGrade` y `sendMessage` en `academic.functions.ts`.
- `createMassAnnouncement` en `admin-extras.functions.ts` (fan-out según `audience_roles`).
- `respondTeacherReferral` en `teacher-referrals.functions.ts` — email genérico "hay una actualización en tu derivación", sin datos clínicos.

Todos los triggers van envueltos en `try/catch` con `console.error` para que un fallo en email nunca rompa la operación de negocio.

### Cron y endpoint

- Ruta pública `src/routes/api/public/email/process.ts`:
  - `POST`, verifica header `x-cron-secret === EMAIL_CRON_SECRET` (timing-safe).
  - Llama `processEmailQueue({ limit: 50 })`.
  - Devuelve `{ processed, sent, failed }`.
- Programar con `pg_cron` cada minuto usando la URL estable `project--{id}.lovable.app/api/public/email/process` y el secreto guardado en Vault (mismo valor que `EMAIL_CRON_SECRET`).

### Secretos requeridos

- `RESEND_API_KEY` — el usuario debe añadirlo en Project Settings → Secrets. Sin él, los emails se encolan y se marcan `failed` con mensaje claro.
- `EMAIL_CRON_SECRET` — generado automáticamente, sincronizado con Vault para pg_cron.
- Opcional `RESEND_FROM_DOMAIN` para el dominio remitente (default `notify.classcenterdr.com`). El usuario debe verificarlo en Resend (SPF/DKIM).

## Orden de ejecución

1. Migración única: campos fiscales en `tenants`, `ncf_sequences`, columnas NCF en `invoices`, función `next_ncf`, tablas `email_queue`/`email_log`, RLS/GRANTs.
2. Server functions NCF + integración en `createInvoice`/`getInvoice`.
3. UI de configuración fiscal y PDF de factura.
4. Helpers de email + plantillas + triggers en los 6 eventos.
5. Ruta pública `/api/public/email/process` y programación de `pg_cron`.
6. Instrucciones al usuario para añadir `RESEND_API_KEY` y verificar dominio en Resend.

## Fuera de alcance (Fase 2+)

- Pasarela de pago (explícitamente excluida).
- Envío real a DGII / e-CF firmado digitalmente (solo asignación y control de secuencias; no firma XML ni transmisión).
- Notas de crédito / anulación con NCF de referencia.
- Editor visual de plantillas de email (se dejan hardcoded en `.server.ts`).
