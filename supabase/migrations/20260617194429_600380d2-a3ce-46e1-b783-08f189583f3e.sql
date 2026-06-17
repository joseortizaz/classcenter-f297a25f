
CREATE TABLE public.class_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  content TEXT,
  external_url TEXT,
  attachment_path TEXT,
  attachment_name TEXT,
  attachment_mime TEXT,
  attachment_size BIGINT,
  published BOOLEAN NOT NULL DEFAULT true,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX class_materials_class_idx ON public.class_materials(class_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_materials TO authenticated;
GRANT ALL ON public.class_materials TO service_role;

ALTER TABLE public.class_materials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Teachers manage their class materials"
ON public.class_materials FOR ALL TO authenticated
USING (public.is_teacher_of_class(auth.uid(), class_id) OR public.has_role(auth.uid(), tenant_id, 'admin'))
WITH CHECK (public.is_teacher_of_class(auth.uid(), class_id) OR public.has_role(auth.uid(), tenant_id, 'admin'));

CREATE POLICY "Students and parents can read published materials"
ON public.class_materials FOR SELECT TO authenticated
USING (
  published AND (
    public.is_enrolled_in_class(auth.uid(), class_id)
    OR public.parent_has_student_in_class(auth.uid(), class_id)
  )
);

CREATE TRIGGER trg_class_materials_updated
BEFORE UPDATE ON public.class_materials
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
