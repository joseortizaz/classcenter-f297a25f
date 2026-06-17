# Núcleo Académico — Paneles por Rol

Extiende Class Center con el módulo académico mínimo para los cuatro roles solicitados, reusando el multi-tenant + RLS ya implementados.

## Alcance

### 1. Modelo de datos (migración)
Tablas nuevas con RLS por tenant y por rol:

- `academic_periods` — año/cuatrimestre activo del colegio.
- `subjects` — asignaturas (Matemática, Lengua, etc).
- `classes` — sección concreta: subject + grade + section + período + profesor titular.
- `enrollments` — vincula `student_id` (auth user con rol `student`) ↔ `class_id`.
- `parent_links` — vincula `parent_id` ↔ `student_id` (un padre puede tener varios hijos).
- `assignments` — tareas con fecha de entrega, puntaje máx y descripción.
- `grades` — calificación por alumno: `assignment_id` o nota de período + puntaje + comentario.
- `attendance` — registro diario por clase: `present | absent | late | excused`.
- `messages` — hilo simple profesor↔padre/estudiante (no chat en tiempo real; bandeja).

Helpers SQL: `is_teacher_of_class()`, `is_enrolled_in_class()`, `is_parent_of(student_id)` (SECURITY DEFINER) para policies sin recursión.

### 2. Rutas y navegación
Switch en `/dashboard` que detecta los roles del usuario y muestra accesos:

```text
/admin                        (ya existe — extender con "Académico")
/admin/academico              gestión de períodos, asignaturas, clases, matrícula
/profesor                     bandeja de clases del profesor
/profesor/clase/$classId      asistencia + tareas + calificaciones de esa clase
/estudiante                   resumen del estudiante: clases, próximas tareas, notas
/estudiante/clase/$classId    detalle de una clase (notas, asistencia, tareas)
/padre                        selector de hijo + resumen
/padre/hijo/$studentId        vista consolidada del hijo (mismas pestañas que /estudiante)
/mensajes                     bandeja compartida (todos los roles)
```

### 3. Server functions (`src/lib/academic.functions.ts`)
Todas con `requireSupabaseAuth` y validación Zod. Las RLS hacen el filtrado real; las funciones aportan tipado y ergonomía:

- **Admin**: CRUD de períodos, asignaturas, clases; asignar profesor; matricular estudiantes; vincular padres a hijos.
- **Profesor**: listar mis clases; listar estudiantes de una clase; crear tarea; registrar calificación; marcar asistencia del día.
- **Estudiante / Padre**: listar clases, tareas próximas, mis notas, mi asistencia.
- **Mensajes**: enviar/recibir; lista por hilo.

### 4. UI por rol

**Profesor** (`/profesor`):
- Tarjetas de clases (asignatura · grado · cantidad de alumnos).
- En `/profesor/clase/$id`: 3 pestañas — *Asistencia* (lista del día con toggles), *Tareas* (crear + listar + calificar), *Calificaciones* (matriz alumno×tarea con promedio).

**Estudiante** (`/estudiante`):
- Próximas entregas (7 días), promedio por asignatura, % de asistencia.
- Detalle por clase con notas y tareas.

**Padre** (`/padre`):
- Si tiene varios hijos: selector; si tiene uno, redirección directa.
- Mismo detalle pero en modo lectura, más botón "Contactar profesor" → `/mensajes`.

**Admin académico** (nueva pestaña en `/admin`):
- Gestor de período activo, alta de asignaturas, creación de clases con select de profesor y estudiantes a matricular, vincular padre↔hijo.

**Mensajes** (`/mensajes`):
- Lista de hilos a la izquierda, conversación a la derecha. Crear hilo nuevo desde la vista de padre/profesor.

### 5. Seed de demo
Migración añade datos al tenant `demo`: 1 período activo (2025-2026), 3 asignaturas, 2 clases de 6° Primaria, y placeholder de cómo asignar profesores/estudiantes una vez creados desde el panel admin.

## Detalles técnicos

- Reutiliza el patrón de `wellbeing.functions.ts` (server fn + Zod + RLS).
- Sigue el shape canónico TanStack Query: `ensureQueryData` en loaders cuando aplique; en estos paneles client-side basta con `useQuery` + `useServerFn` (mismo patrón ya usado).
- Cada nueva tabla cumple la regla obligatoria: `CREATE TABLE` + `GRANT` a `authenticated`/`service_role` + `ENABLE RLS` + `CREATE POLICY` en la misma migración.
- Policies clave:
  - `grades` SELECT: profesor de la clase OR alumno propietario OR padre vinculado.
  - `attendance` mismo patrón.
  - `assignments` SELECT: profesor de la clase OR alumno matriculado OR padre vinculado; INSERT/UPDATE solo profesor.
  - `messages` SELECT/INSERT solo a participantes del hilo.

## Fuera de alcance (siguiente iteración)
- Aula virtual con materiales/archivos subidos.
- Notificaciones push / email automáticos.
- Boletín PDF firmado (apoyará luego en el módulo de firma digital ya creado).
- Calendario académico unificado.
- Pagos / estado de cuenta (ya descartado para MVP).

## Orden de implementación
1. Migración (tablas + policies + helpers + seed).
2. `academic.functions.ts` con todas las server fns.
3. Rutas profesor (mayor densidad de UI).
4. Rutas estudiante y padre.
5. Pestaña "Académico" en `/admin`.
6. Rutas de mensajes.
7. Wiring de navegación en `/dashboard` según roles.
