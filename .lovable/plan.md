# Fase 1 (ajustada): NCF/e-CF + Emails transaccionales con Resend

Alcance: solo planificación técnica. No se implementa hasta aprobación. Se excluye pasarela de pago.

---

## Entregable 1 — Comprobantes fiscales (NCF/e-CF)

### 1.1 Modelo de datos (migración única)

Nueva tabla `public.ncf_sequences` (una fila por secuencia activa/histórica de cada tenant):

- `tenant_id uuid` (FK tenants)
- `ncf_type text` — B01, B02, B14, B15, E31, E32, E34, E45… (validado por CHECK en enum de texto)
- `prefix text` — normalmente coincide con `ncf_type` (ej. "B02")
- `range_from int` / `range_to int` — límites autorizados por DGII
- `next_sequence int` — próximo consecutivo a emitir
- `expires_on date` — fecha de vencimiento de la autorización
- `is_active boolean` — solo una activa por (`tenant_id`, `ncf_type`)
- `alert_threshold int default 50` — cuántos comprobantes restantes disparan alerta
- `created_at`, `updated_at`

Índice único parcial: `(tenant_id, ncf_type) WHERE is_active`.

Extender `public.invoices` con columnas opcionales:
- `ncf text` (nullable) — el NCF emitido, ej. "B0200000123"
- `ncf_type text` (nullable)
- `ncf_sequence_id uuid` (nullable, FK ncf_sequences)
- índice único parcial `(tenant_id, ncf) WHERE ncf IS NOT NULL`

Extender `public.tenants`:
- `ncf_enabled boolean default false`
- `rnc text` (RNC del colegio, requerido para facturar con NCF)
- `fiscal_name text` (razón social si difiere del `name`)

GRANTs + RLS: `ncf_sequences` legible/editable solo por `admin` del tenant (via `has_role`) y `service_role`. `authenticated` NO. Trigger `set_updated_at`.

Función SECURITY DEFINER `public.next_ncf(_tenant uuid, _type text)` que, en transacción, incrementa `next_sequence` de la secuencia activa y devuelve el NCF formateado (`prefix || lpad(seq, 8, '0')`). Verifica que `next_sequence <= range_to` y que `expires_on >= today`; si no, lanza excepción con mensaje claro. Ejecutable por `authenticated` (los server fns la llaman bajo RLS del usuario admin), o mejor: solo por `service_role` y se invoca vía `supabaseAdmin` dentro de `createInvoice`.

### 1.2 Server functions (`src/lib/finance.functions.ts` y nuevo `src/lib/ncf.functions.ts`)

Nuevo archivo `ncf.functions.ts`:
- `listNcfSequences()` — admin, lista todas las secuencias del tenant con consumo (`range_to - next_sequence + 1` restantes) y flag de alerta.
- `upsertNcfSequence(input)` — admin, valida rango y coherencia (`range_from <= next_sequence <= range_to`).
- `deactivateNcfSequence({ id })` — admin.
- `getTenantFiscalConfig()` / `updateTenantFiscalConfig({ ncf_enabled, rnc, fiscal_name })` — admin.

Modificar `createInvoice`:
- Aceptar campo opcional `ncf_type` (si el tenant tiene múltiples tipos activos).
- Si `tenants.ncf_enabled = true`: cargar `supabaseAdmin` dentro del handler, invocar `next_ncf(tenant_id, chosen_type)`, guardar `ncf`, `ncf_type`, `ncf_sequence_id` junto al `INSERT` de la factura.
- Si el tenant no tiene NCF habilitado o no hay secuencia activa válida, seguir como hoy sin NCF (no bloquear facturación).
- `cancelInvoice` NO libera el NCF (comportamiento DGII estándar: se conserva y se marca la factura anulada).

Extender `getInvoice` para devolver `ncf`, `ncf_type`, `rnc` del tenant y `fiscal_name`.

### 1.3 UI

- Nueva pestaña **"Configuración fiscal"** en `src/routes/admin_.finanzas.tsx` (o ruta hija `admin_.finanzas.fiscal.tsx`) con:
  - Formulario de datos fiscales del tenant (RNC, razón social, toggle "Habilitar NCF").
  - Tabla de secuencias NCF con acciones (crear, editar, desactivar).
  - Barra de progreso de consumo y badge de alerta cuando queden ≤ `alert_threshold` o expiración < 30 días.
- En la lista de facturas y en `admin_.finanzas.$invoiceId.tsx`: mostrar columna/campo **NCF** cuando exista.
- En `src/lib/report-card-pdf.ts` NO aplica; el PDF relevante es el de factura. Como aún no existe un PDF de factura, se añadirá una función mínima `downloadInvoicePdf` en `src/lib/invoice-pdf.ts` (usando jsPDF ya instalado) que incluya: encabezado con nombre/RNC del tenant, NCF si existe, items, totales y estado. Botón "Descargar PDF" en la vista de detalle de factura.

### 1.4 Casos borde / validaciones

- Emisión concurrente: el `UPDATE ... RETURNING` dentro de `next_ncf` es atómico → no se duplican consecutivos.
- Si `next_sequence` supera `range_to` al intentar emitir: la factura se crea igualmente **sin NCF** y se marca alerta al admin, o se rechaza (decisión: **rechazar** con mensaje "Secuencia NCF agotada; configure una nueva antes de facturar"). Confirmable en revisión.
- Secuencia vencida: se rechaza con mensaje explícito.

---

## Entregable 2 — Emails transaccionales con Resend

### 2.1 Infra

- Añadir conector Resend vía `standard_connectors--connect` (gateway-backed). Secreto `RESEND_API_KEY` disponible en server runtime.
- El usuario debe verificar en Resend un dominio propio (ej. `notify.classcenterdr.com`). Mientras tanto se puede probar solo con la cuenta owner.
- No usar el sistema built-in de Lovable Emails (usuario pidió Resend explícitamente).

### 2.2 Helper de envío (`src/lib/email/send.server.ts`)

Módulo server-only con:
- `sendEmail({ to, subject, html, tenantId })` — llama al gateway Resend con `from: "<Tenant Name> <notify@classcenterdr.com>"` derivado del tenant.
- Antes de enviar consulta `notification_preferences` del destinatario y respeta:
  - `email_enabled = false` → no envía.
  - `kind` no incluido en `email_kinds` → no envía.
  - Quiet hours activas → **encola** (nueva tabla `email_queue` simple: `id, user_id, tenant_id, kind, subject, html, scheduled_for, sent_at, error`) para envío diferido.
- Idempotencia: parámetro opcional `idempotency_key` (ej. `payment:{id}`), tabla `email_log` con unique key para evitar duplicados.

### 2.3 Procesamiento de cola

- Server route `src/routes/api/public/email/process.ts` (POST, protegido por header `x-cron-secret` comparando con `EMAIL_CRON_SECRET` generado con `generate_secret`) que procesa filas de `email_queue` con `scheduled_for <= now()` y `sent_at IS NULL`.
- Cron via `pg_cron` cada minuto llamando a esa URL estable (`project--<id>.lovable.app/api/public/email/process`).

### 2.4 Plantillas (`src/lib/email/templates/`)

Funciones puras `(data) => { subject, html }` en español, HTML inline-styled sencillo con:
- Encabezado con logo (`tenants.logo_url`) y nombre del tenant.
- Cuerpo del mensaje.
- CTA "Ver en el portal" → deep link a la ruta correspondiente (`/mis-finanzas`, `/mensajes`, `/estudiante/clase/:id`, `/bienestar`, `/dashboard`).
- Footer con dirección/contacto del tenant y aviso de preferencias.

Plantillas iniciales:
1. `invoice_issued` — nueva factura (incluye número, NCF si existe, total, vencimiento).
2. `payment_recorded` — pago confirmado.
3. `grade_published` — nueva calificación (materia + puntaje, sin comentarios sensibles).
4. `announcement_new` — nuevo comunicado (título + primer párrafo).
5. `message_new` — nuevo mensaje interno (remitente + asunto; SIN cuerpo completo, forzar login).
6. `wellbeing_status_change` — cambio de estado de derivación. **Cuerpo genérico**: "Hay una actualización en tu proceso de bienestar. Ingresa al portal para verla." Sin datos clínicos, sin nombre del estudiante en asunto.

### 2.5 Disparadores

Los triggers SQL existentes (`trg_notify_*`) ya insertan en `notifications` y son SECURITY DEFINER. Para email, dos opciones:

**Opción elegida**: disparar el envío desde los **server functions de alto nivel** que ya invocan la acción (más simple, testeable, sin `pg_net`):
- `recordPayment` → tras el UPDATE, encolar `payment_recorded` al estudiante y padres vinculados.
- `createInvoice` → encolar `invoice_issued`.
- Server fn de calificar (buscar en `academic.functions.ts`) → `grade_published`.
- Server fn de crear anuncio (`admin_.comunicados`) → `announcement_new` a la audiencia.
- Server fn de enviar mensaje → `message_new`.
- Server fn de cambiar estado de derivación en bienestar → `wellbeing_status_change`.

Cada llamada usa `idempotency_key` derivado del ID del evento.

### 2.6 UI

- Extender `src/routes/estudiante_.notificaciones.tsx` (y equivalentes) con enlace "Enviar email de prueba" para que el usuario valide su configuración.
- En panel admin del colegio: pequeño dashboard "Emails enviados últimos 7 días" leyendo `email_log` (opcional, marcable como stretch).

---

## Orden de ejecución sugerido tras aprobación

1. Migración: `tenants` fiscal fields + `ncf_sequences` + `invoices` NCF cols + `email_queue` + `email_log` + función `next_ncf` + RLS/GRANTs.
2. Server functions NCF y modificación de `createInvoice`.
3. UI configuración fiscal + visualización de NCF + PDF factura.
4. Conector Resend + helper `sendEmail` + plantillas.
5. Cableado en server functions de negocio + ruta de cron + `pg_cron`.
6. QA manual: crear NCF, emitir factura, verificar recepción de email respetando preferencias/quiet hours.

## Preguntas abiertas (confirmar antes de construir)

1. ¿Tipos de NCF prioritarios para colegios? (Sugerido: **B02** consumidor final y **B01** crédito fiscal; opcional **E31/E32** si ya usan e-CF).
2. ¿Rechazar facturación cuando la secuencia NCF esté agotada, o permitir crear la factura sin NCF con alerta? (Sugerido: **rechazar**.)
3. Dominio para `from` de Resend: ¿usamos `notify.classcenterdr.com` global o queremos permitir que cada colegio configure el suyo más adelante? (Sugerido: **global ahora**, per-tenant en fase futura.)
