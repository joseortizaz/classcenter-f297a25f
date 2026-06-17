
-- ============ Notifications table ============
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('academic','finance','communication','system')),
  title text NOT NULL,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, read_at, created_at DESC);

GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user reads own notifications" ON public.notifications
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "user updates own notifications" ON public.notifications
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "user deletes own notifications" ON public.notifications
  FOR DELETE TO authenticated USING (user_id = auth.uid());

ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- ============ Helper to insert ============
CREATE OR REPLACE FUNCTION public._notify(_tenant uuid, _user uuid, _kind text, _title text, _body text, _link text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications (tenant_id, user_id, kind, title, body, link)
  VALUES (_tenant, _user, _kind, _title, _body, _link);
$$;

-- ============ Trigger: grades ============
CREATE OR REPLACE FUNCTION public.trg_notify_grade() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_title text; v_class uuid; v_subject text;
BEGIN
  SELECT a.title, a.class_id INTO v_title, v_class FROM public.assignments a WHERE a.id = NEW.assignment_id;
  SELECT s.name INTO v_subject FROM public.classes c JOIN public.subjects s ON s.id = c.subject_id WHERE c.id = v_class;
  PERFORM public._notify(NEW.tenant_id, NEW.student_id, 'academic',
    'Nueva calificación', COALESCE(v_subject,'') || ' · ' || COALESCE(v_title,'') || ': ' || NEW.score,
    '/estudiante/clase/' || v_class::text);
  INSERT INTO public.notifications (tenant_id, user_id, kind, title, body, link)
  SELECT NEW.tenant_id, pl.parent_id, 'academic',
    'Nueva calificación de su hijo/a',
    COALESCE(v_subject,'') || ' · ' || COALESCE(v_title,'') || ': ' || NEW.score,
    '/padre'
  FROM public.parent_links pl WHERE pl.student_id = NEW.student_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_grades_notify AFTER INSERT ON public.grades
FOR EACH ROW EXECUTE FUNCTION public.trg_notify_grade();

-- ============ Trigger: assignments ============
CREATE OR REPLACE FUNCTION public.trg_notify_assignment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.notifications (tenant_id, user_id, kind, title, body, link)
  SELECT NEW.tenant_id, e.student_id, 'academic',
    'Nueva tarea: ' || NEW.title,
    CASE WHEN NEW.due_date IS NOT NULL THEN 'Entrega: ' || NEW.due_date::text ELSE NULL END,
    '/estudiante/clase/' || NEW.class_id::text
  FROM public.enrollments e WHERE e.class_id = NEW.class_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_assignments_notify AFTER INSERT ON public.assignments
FOR EACH ROW EXECUTE FUNCTION public.trg_notify_assignment();

-- ============ Trigger: invoices ============
CREATE OR REPLACE FUNCTION public.trg_notify_invoice() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._notify(NEW.tenant_id, NEW.student_id, 'finance',
    'Factura emitida ' || NEW.number,
    'Total: ' || NEW.currency || ' ' || NEW.total || ' · vence ' || NEW.due_date::text,
    '/mis-finanzas');
  INSERT INTO public.notifications (tenant_id, user_id, kind, title, body, link)
  SELECT NEW.tenant_id, pl.parent_id, 'finance',
    'Factura emitida ' || NEW.number,
    'Total: ' || NEW.currency || ' ' || NEW.total || ' · vence ' || NEW.due_date::text,
    '/mis-finanzas'
  FROM public.parent_links pl WHERE pl.student_id = NEW.student_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_invoices_notify AFTER INSERT ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.trg_notify_invoice();

-- ============ Trigger: payments ============
CREATE OR REPLACE FUNCTION public.trg_notify_payment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_student uuid; v_number text;
BEGIN
  SELECT student_id, number INTO v_student, v_number FROM public.invoices WHERE id = NEW.invoice_id;
  PERFORM public._notify(NEW.tenant_id, v_student, 'finance',
    'Pago registrado',
    'Factura ' || COALESCE(v_number,'') || ' · ' || NEW.currency || ' ' || NEW.amount,
    '/mis-finanzas');
  INSERT INTO public.notifications (tenant_id, user_id, kind, title, body, link)
  SELECT NEW.tenant_id, pl.parent_id, 'finance',
    'Pago registrado',
    'Factura ' || COALESCE(v_number,'') || ' · ' || NEW.currency || ' ' || NEW.amount,
    '/mis-finanzas'
  FROM public.parent_links pl WHERE pl.student_id = v_student;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_payments_notify AFTER INSERT ON public.payments
FOR EACH ROW EXECUTE FUNCTION public.trg_notify_payment();

-- ============ Trigger: messages ============
CREATE OR REPLACE FUNCTION public.trg_notify_message() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_from text;
BEGIN
  SELECT full_name INTO v_from FROM public.profiles WHERE id = NEW.sender_id;
  PERFORM public._notify(NEW.tenant_id, NEW.recipient_id, 'communication',
    'Mensaje de ' || COALESCE(v_from,'usuario'),
    COALESCE(NEW.subject, left(NEW.body, 120)),
    '/mensajes');
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_messages_notify AFTER INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.trg_notify_message();

-- ============ Trigger: announcements (fan-out to all tenant profiles) ============
CREATE OR REPLACE FUNCTION public.trg_notify_announcement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.notifications (tenant_id, user_id, kind, title, body, link)
  SELECT NEW.tenant_id, p.id, 'communication',
    'Anuncio: ' || NEW.title,
    left(COALESCE(NEW.body,''), 200),
    '/dashboard'
  FROM public.profiles p WHERE p.tenant_id = NEW.tenant_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_announcements_notify AFTER INSERT ON public.announcements
FOR EACH ROW EXECUTE FUNCTION public.trg_notify_announcement();
