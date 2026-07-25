
## 0) Backlog menor (no se implementa ahora)

Agregar a `.lovable/plan.md` una sección **"Backlog / Deuda menor"**:

- `src/routes/estudiante_.notificaciones.tsx` líneas 134-137: el aviso "El envío por correo requiere que el colegio finalice la configuración de su dominio de envío" está desactualizado tras migrar a Lovable Emails con `notify.classcenterdr.com` verificado. Acción futura: eliminar el bloque o hacerlo condicional a un check real del estado del dominio del tenant (p.ej. server fn `getTenantEmailStatus()` que consulte `email_domain--check_email_domain_status` o una tabla `tenant_email_config`).

---

## Fase 2 — Plan técnico

### a) WhatsApp Business API (avisos y recordatorios de pago)

**Dependencias externas que debes resolver tú antes de construir:**

1. **Meta Business Account** verificada (Business Manager).
2. **Número de teléfono dedicado** (no puede haber sido usado en WhatsApp personal reciente) verificado en WhatsApp Business Platform. En Rep. Dominicana lo típico es un número fijo o móvil nuevo.
3. **WhatsApp Business Account (WABA)** creada dentro del Business Manager, con el número asignado.
4. **Display name** aprobado por Meta (proceso de revisión, 1-3 días).
5. **Plantillas de mensaje (HSM)** aprobadas por Meta para cada tipo de aviso — no se puede enviar texto libre a un usuario que no haya escrito en las últimas 24h. Plantillas mínimas a solicitar en el panel de Meta:
   - `invoice_issued_v1` (categoría UTILITY): número factura, monto, vencimiento, link.
   - `payment_reminder_v1` (UTILITY): días vencidos, monto, link.
   - `payment_received_v1` (UTILITY): confirmación de pago.
   - `grade_published_v1` (UTILITY): materia, título, nota.
   - `announcement_v1` (MARKETING o UTILITY según contenido): título + resumen.
   - `appointment_reminder_v1` (UTILITY): fecha, hora, con quién.
   
   Cada plantilla tarda ~24h en aprobarse. Los rechazos son comunes por copy promocional.
6. **Proveedor**: dos caminos. Recomiendo el 2:
   - **Cloud API oficial de Meta** (gratis para bajo volumen, más setup).
   - **Twilio WhatsApp** o **360dialog** como BSP — menos fricción, ya está listado como conector en Lovable (verificar con `standard_connectors--list_app_connectors` al arrancar la implementación). Twilio también sirve para SMS de respaldo.
7. **Costo**: Meta cobra por conversación iniciada por el negocio (~USD 0.03-0.08 en RD). Definir tope mensual por tenant.
8. **Consentimiento (opt-in)** documentado: cada padre/alumno debe aceptar recibir avisos por WhatsApp antes del primer envío (requisito de Meta). Se registra en `notification_preferences`.

**Migración**:

- Ampliar `notification_preferences`:
  - `whatsapp_enabled boolean default false`
  - `whatsapp_kinds text[] default '{finance,academic,communication}'`
  - `whatsapp_optin_at timestamptz` (fecha del consentimiento explícito)
- Añadir a `profiles`: `phone_e164 text` (normalizado con código país, único por tenant si se necesita). Ya existe `phone`; se normaliza y valida.
- Nueva `whatsapp_queue` (misma forma que `email_queue`):
  - `id, tenant_id, user_id, to_phone text, kind text, template_name text, template_variables jsonb, idempotency_key text unique, scheduled_for, attempts, sent_at, error, provider_message_id text`
- Nueva `whatsapp_log` (append-only, RLS admin del tenant):
  - `id, tenant_id, user_id, to_phone, template_name, status (sent|delivered|read|failed|skipped_preferences|skipped_no_optin), provider_message_id, error, created_at`
- Nueva `whatsapp_templates` (catálogo local espejo de Meta):
  - `id, name, category, language, variables jsonb, body_preview text, is_active boolean` — para que el admin sepa qué plantillas existen sin ir a Meta.
- Trigger `whatsapp_queue_wake` análogo a `email_queue_wake` para arrancar el cron sólo si hay pendientes.

**Server functions / rutas**:

- `src/lib/whatsapp/send.server.ts`:
  - `enqueueWhatsappForUser({ tenantId, userId, kind, templateName, variables, idempotencyKey })` — valida opt-in, `whatsapp_enabled`, `kind ∈ whatsapp_kinds`, quiet hours (mismo tratamiento que email).
  - `sendViaProvider({ to, templateName, language, components })` — POST al BSP (gateway del conector si existe, o REST directo con `WHATSAPP_ACCESS_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID` como secretos).
- `src/lib/whatsapp/triggers.server.ts` — engancha en los mismos puntos que email: `createInvoice`, `recordPayment`, `setGrade`, `createMassAnnouncement`, más recordatorios de pago (nuevo job — ver siguiente punto).
- Ruta pública `src/routes/api/public/whatsapp/webhook.ts` — recibe callbacks de Meta/Twilio (verifica firma HMAC), actualiza `whatsapp_log.status` con `delivered/read/failed`.
- **Cron de recordatorios de pago**: `pg_cron` diario a las 9am que busca facturas con `due_date` en `-3d, 0d, +7d` y encola `payment_reminder_v1`. Server fn `enqueuePaymentReminders()`.
- Nueva ruta interna `src/routes/api/public/whatsapp/process.ts` que despacha la cola (patrón espejo del email_queue).

**Decisión de arquitectura: canal aparte, no reemplazo del email**.
- Mismo `notification_preferences` (kinds compartidos), pero flags `email_enabled` y `whatsapp_enabled` independientes.
- Los triggers de negocio llaman **ambos** helpers (`enqueueEmailForUser` + `enqueueWhatsappForUser`); cada uno respeta sus propias preferencias.
- Razón: los avisos son complementarios (email = detalle + adjuntos, WhatsApp = urgencia + click-through). Unificarlos obligaría a elegir uno y perderíamos alcance.

**UI**:

- `src/routes/estudiante_.notificaciones.tsx` (y equivalente para padre): agregar sección WhatsApp con toggle de opt-in, input de teléfono E.164 con validación, casillas por `kind`. Registrar `whatsapp_optin_at` al aceptar.
- `src/routes/admin_.comunicados.tsx`: al crear anuncio, checkbox "También enviar por WhatsApp" (solo si tenant tiene WABA configurada).
- Nueva `src/routes/admin_.mensajeria.tsx` (o pestaña en Finanzas): dashboard de envíos WhatsApp — cola, entregas, tasa de lectura, costo estimado, gestión de plantillas locales.
- `src/routes/admin_.finanzas.tsx`: nueva pestaña "Recordatorios automáticos" con toggle y días configurables (`-3, 0, +7`).

**Secretos requeridos** (usuario los añade en Project Settings → Secrets tras completar setup en Meta/Twilio):
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET` (para verificar firma del webhook).

---

### b) Calendario institucional centralizado

**Estado actual**:
- `tenant_events` — eventos publicados en la landing pública (visibles a anónimos).
- `class_schedule` — horario semanal por clase (recurrente).
- `assignments.due_date` — fechas de entrega por clase.
- `academic_periods` — bloques del año.
- No hay tabla de feriados, exámenes globales, ni reuniones institucionales.
- `src/routes/estudiante_.calendario.tsx` compone tareas + eventos del tenant filtrando por relevancia del estudiante.

**Decisión: NO unificar `tenant_events` con el nuevo módulo institucional**. Razón:
- `tenant_events` es *marketing público* (open house, feria científica) con audiencia externa.
- El calendario institucional interno tiene semántica distinta: feriados oficiales, ventanas de exámenes con impacto académico, reuniones de personal, días sin clase. Distintos permisos, distintas categorías, distinto ciclo de vida.
- **Sí unificar la vista**: el calendario del estudiante/padre/profesor consume *ambas fuentes* + tareas + horario, pero cada tabla mantiene su modelo.

**Migración**:

- Nueva `institutional_calendar`:
  - `id, tenant_id, title, description, category text` (`feriado | examen | reunion | sin_clases | actividad | evaluacion_docente | otro`)
  - `starts_at timestamptz, ends_at timestamptz, all_day boolean`
  - `location text, color text` (hex opcional)
  - `audience_roles app_role[]` (vacío = todos)
  - `grade_levels text[]` (vacío = todos los grados; útil para exámenes de un nivel específico)
  - `is_recurring boolean, recurrence_rule text` (RRULE iCal, por si un feriado se repite anualmente)
  - `source text default 'manual'` (`manual | official_holidays_do` — permite sembrar feriados oficiales de RD por defecto)
  - `created_by, created_at, updated_at`
- Índice `(tenant_id, starts_at)`.
- RLS:
  - SELECT: `authenticated` del mismo tenant, filtrado en la app por `audience_roles`/`grade_levels` (o directamente en la política si preferimos).
  - INSERT/UPDATE/DELETE: admin y secretaria del tenant (`has_role(auth.uid(), tenant_id, 'admin' | 'secretary')`).
- Seed opcional: feriados oficiales de RD del año en curso, insertados al crear un tenant nuevo (post-hook en `handle_new_tenant` o server fn `seedDominicanHolidays(tenant_id)` que el admin dispara).

**Server functions**:

- `src/lib/calendar.functions.ts`:
  - `listInstitutionalEvents({ from, to })` — filtra por rol y grado del usuario actual.
  - `createInstitutionalEvent(...)`, `updateInstitutionalEvent(...)`, `deleteInstitutionalEvent(...)` — admin/secretaria.
  - `getUnifiedCalendar({ from, to })` — server fn que compone: institutional + tenant_events (públicos filtrados) + assignments del usuario (si es estudiante/profesor/padre) + class_schedule expandido. Devuelve estructura normalizada `{ id, source, title, starts_at, ends_at, category, link }`.
- Ruta pública `src/routes/api/public/calendar.$tenantSlug.ics.ts`:
  - Server route que devuelve un feed **iCalendar (`text/calendar`)** con los eventos institucionales públicos del tenant + `tenant_events`.
  - Autenticada opcionalmente: si el request incluye un `token` de suscripción firmado (server fn `getMyCalendarSubscriptionUrl()` genera un JWT con `user_id + tenant_id`, revocable), el feed añade tareas y horario personales del usuario. Permite suscripción desde Google Calendar / Apple Calendar / Outlook.
- Nueva tabla `calendar_subscription_tokens (id, user_id, token_hash, created_at, revoked_at)` para revocación individual.
- Export puntual: botón "Descargar .ics" en la UI llama a un endpoint que serializa el rango visible.

**UI**:

- Nueva `src/routes/calendario.tsx` — calendario unificado accesible a todos los roles autenticados (mes/semana/agenda). Reemplaza el actual `estudiante_.calendario.tsx` como componente compartido; las rutas por rol quedan como wrappers finos que pasan `role` al componente base.
- `src/routes/admin_.calendario.tsx` (ya existe) se amplía: pestañas **Institucional** (CRUD `institutional_calendar`) + **Vista unificada** (previsualiza lo que ven los usuarios).
- Componentes:
  - `<CalendarView>` — vista mes/semana con react-big-calendar o FullCalendar (verificar compatibilidad con TanStack Start SSR — probablemente `<ClientOnly>`).
  - `<EventDialog>` para crear/editar con selector de categoría, audiencia, grado, all-day, recurrencia básica.
  - Botón "Suscribir en Google Calendar" (copia URL `webcal://…/api/public/calendar/{slug}.ics?token=…`).
  - Botón "Descargar .ics" del rango actual.
- Landing pública sigue mostrando **solo** `tenant_events` (sin cambios).

**Dependencia externa**:
- Librería: `ical-generator` (server-side, pure JS, Worker-compatible) para producir el `.ics`. Verificar antes de instalar que no dependa de módulos Node incompatibles.

---

### c) Buzón de denuncia anónimo (bienestar)

**Estado actual del módulo bienestar**:
- `wellbeing_students` (ficha), `wellbeing_logs` (bitácora cifrada AES-GCM con `WELLBEING_ENCRYPTION_KEY`), `wellbeing_referrals`, `wellbeing_appointments`, `wellbeing_assessments`, `wellbeing_signatures`, `teacher_referrals`.
- Cifrado por `src/lib/wellbeing-crypto.server.ts`.
- Acceso restringido a `psychologist` + `admin` del tenant.

**Diseño clave — anonimato con trazabilidad**:

El reportante puede elegir:
1. **Anónimo total**: no se guarda `reporter_user_id`, la sesión no se registra en `audit_logs` para esa acción, y el psicólogo recibe el reporte sin identidad. Para seguimiento se genera un **código de caso** (`case_code`) que el reportante guarda; con ese código puede volver a entrar (sin login) a ver respuestas del equipo y agregar información.
2. **Confidencial (no anónimo)**: se guarda `reporter_user_id`, pero solo el equipo de bienestar puede verlo; profesores/otros admin nunca.

**Migración**:

- Nueva `wellbeing_reports`:
  - `id uuid`
  - `tenant_id uuid`
  - `case_code text unique` (formato tipo `CC-XXXX-YYYY-ZZZZ`, generado server-side, entropía ≥ 96 bits)
  - `case_code_hash text` (bcrypt/argon2 del código — el texto plano solo se muestra una vez al reportante y nunca se persiste)
  - `is_anonymous boolean not null`
  - `reporter_user_id uuid` (nullable; solo si `is_anonymous = false`)
  - `reporter_role text` (`student | parent | teacher | otro` — declarativo, no verificado si es anónimo)
  - `category text` (`bullying | acoso | violencia | autolesion | drogas | discriminacion | otro`)
  - `severity text` (`baja | media | alta | critica`)
  - `subject_type text` (`self | student | staff | unknown`) — a quién afecta
  - `subject_student_id uuid` (nullable; el reportante puede omitirlo)
  - `ciphertext text, iv text, auth_tag text, key_version int` — narrativa cifrada con el mismo esquema que `wellbeing_logs`
  - `status text` (`nuevo | en_revision | en_intervencion | derivado | cerrado`)
  - `assigned_to uuid` (psicólogo asignado; nullable)
  - `created_at, updated_at`
  - `closed_at, closure_reason text` (nullable)
- Nueva `wellbeing_report_messages` — hilo bidireccional caso ↔ equipo:
  - `id, tenant_id, report_id, direction text` (`from_reporter | from_staff`)
  - `sender_user_id uuid` (null si `from_reporter` anónimo; el staff siempre autenticado)
  - `ciphertext, iv, auth_tag, key_version`
  - `created_at, read_by_reporter_at, read_by_staff_at`
- Nueva `wellbeing_report_attachments` (opcional, fase posterior): almacenamiento en bucket privado, path derivado del hash del código.
- Nueva `wellbeing_report_audit`:
  - `id, tenant_id, report_id, action text, actor_id uuid` (nullable), `actor_role text, metadata jsonb, created_at`
  - Registra únicamente acciones del **staff** (nunca del reportante anónimo, para no filtrar patrones de acceso).
- Índice único sobre `case_code_hash`, no sobre `case_code` (que no se guarda).

**RLS**:
- `wellbeing_reports`:
  - SELECT/UPDATE: solo `psychologist` o `admin` del `tenant_id` (vía `has_role`).
  - INSERT: `authenticated` del tenant O `anon` (para permitir reportes desde padres no logueados o desde un link público del colegio — decisión abierta; si no queremos anónimos totalmente sin login, restringir a `authenticated` y el "anonimato" es solo respecto al staff, no al sistema).
  - DELETE: denegado.
- `wellbeing_report_messages`:
  - SELECT/INSERT staff: `psychologist`/`admin`.
  - El reportante NO usa RLS — accede vía server function pública que valida `case_code` contra `case_code_hash` (Argon2), rate-limited.
- GRANTs correspondientes (`authenticated`, `anon` si aplica, `service_role`).

**Server functions / rutas**:

- `src/lib/wellbeing-reports.functions.ts`:
  - `submitAnonymousReport({ tenant_slug, category, severity, subject_type, subject_student_id?, narrative, is_anonymous })` — pública (sin `requireSupabaseAuth`), rate-limited por IP (contador en tabla `rate_limit_hits` o header de Cloudflare). Genera `case_code`, hashea, cifra narrativa, inserta, devuelve `case_code` **una sola vez**. Notifica a psicólogos del tenant vía `_notify` + email (sin exponer contenido: solo "Nuevo reporte, severidad X, categoría Y").
  - `getReportByCaseCode({ case_code })` — pública, valida hash, devuelve estado + mensajes descifrados del hilo. Rate-limited.
  - `postReporterMessage({ case_code, message })` — pública, valida hash, cifra e inserta como `from_reporter`.
  - `listReports({ status?, severity? })` — staff-only.
  - `getReport({ id })` — staff-only, descifra narrativa y mensajes. Registra en `wellbeing_report_audit`.
  - `updateReportStatus({ id, status, closure_reason? })` — staff-only.
  - `postStaffMessage({ report_id, message })` — staff-only, cifra e inserta.
  - `assignReport({ id, psychologist_id })` — admin o psicólogo lead.
- `src/lib/wellbeing-reports-crypto.server.ts` — reusa `wellbeing-crypto.server.ts` (mismo `WELLBEING_ENCRYPTION_KEY`, `key_version`).
- Trigger de notificación a psicólogos análogo a `trg_notify_teacher_referral`, pero sin exponer datos del reportante ni el student en el body.

**Consideraciones de anonimato**:
- Al hacer `INSERT` anónimo, la server function **no** debe llamar a la Supabase con el JWT del reportante logueado (usar `supabaseAdmin` explícitamente, sin `context.userId`). Si el usuario está logueado y elige anónimo, hay que dejarle claro en la UI que **el registro no lo relacionará con él** — y auditar que efectivamente no queda rastro en `wellbeing_report_audit`.
- Nunca escribir `reporter_user_id` en `audit_logs`, `email_log`, o cualquier tabla derivada cuando `is_anonymous = true`.
- El código de caso **no** se envía por email (rompería anonimato de correo). Se muestra en pantalla + botón "descargar PDF con mi código".
- Metadata mínima: no guardar IP, user-agent, geolocalización.

**UI**:

- Ruta pública `src/routes/reportar.tsx` (o `/{tenant_slug}/reportar`): formulario multi-paso — categoría → severidad → a quién afecta → narrativa → anónimo sí/no → confirmación con `case_code`.
- Ruta pública `src/routes/seguimiento.tsx`: input del `case_code` → vista del hilo → poder responder.
- `src/routes/bienestar_.gestion.tsx`: nueva pestaña **"Buzón anónimo"** — lista de reportes con filtros por estado/severidad, badges de urgencia, vista de detalle con hilo bidireccional, botones de estado y asignación, integración con crear derivación (`wellbeing_referrals`) o cita (`wellbeing_appointments`) desde el reporte.
- Widget de acceso: enlace discreto en el footer público del tenant "Reportar una situación (anónimo)" y en `src/routes/estudiante.tsx` / `src/routes/padre.tsx`.

**Sin dependencias externas** — reusa cifrado y patrones existentes. Solo requiere confirmar que `WELLBEING_ENCRYPTION_KEY` ya está en secretos (lo está).

---

## Orden sugerido de ejecución

1. Buzón anónimo (c) — sin dependencias externas, alto impacto de valor.
2. Calendario institucional (b) — solo requiere validar librería `.ics`.
3. WhatsApp (a) — bloqueado por setup en Meta que tú debes iniciar en paralelo desde ya (Business Manager + verificación de número + solicitud de plantillas — puede tomar 1-2 semanas).

## Acciones que necesito de ti antes de construir

- **Para WhatsApp**: crear Business Manager, verificar número, decidir BSP (Meta Cloud directo vs Twilio/360dialog), enviar plantillas a aprobación. Cuando estén aprobadas, añadir secretos.
- **Para calendario**: confirmar si quieres sembrar feriados oficiales de RD por defecto en tenants nuevos.
- **Para buzón**: confirmar si el reporte anónimo debe ser accesible **sin login** desde un link público del colegio (`anon` en RLS) o solo desde usuarios autenticados (anonimato solo frente al staff). Recomiendo la primera.
