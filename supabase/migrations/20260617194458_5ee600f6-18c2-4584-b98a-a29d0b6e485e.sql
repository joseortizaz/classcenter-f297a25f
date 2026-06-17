
CREATE POLICY "Teachers upload class material files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'class-materials'
  AND public.is_teacher_of_class(auth.uid(), (split_part(name, '/', 1))::uuid)
);

CREATE POLICY "Teachers modify class material files"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'class-materials'
  AND public.is_teacher_of_class(auth.uid(), (split_part(name, '/', 1))::uuid)
);

CREATE POLICY "Teachers delete class material files"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'class-materials'
  AND public.is_teacher_of_class(auth.uid(), (split_part(name, '/', 1))::uuid)
);

CREATE POLICY "Class participants read class material files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'class-materials' AND (
    public.is_teacher_of_class(auth.uid(), (split_part(name, '/', 1))::uuid)
    OR public.is_enrolled_in_class(auth.uid(), (split_part(name, '/', 1))::uuid)
    OR public.parent_has_student_in_class(auth.uid(), (split_part(name, '/', 1))::uuid)
  )
);
