
CREATE POLICY "admin manage receipts" ON storage.objects FOR ALL TO authenticated
USING (bucket_id = 'payment-receipts' AND public.has_role(auth.uid(), public.current_user_tenant(), 'admin'))
WITH CHECK (bucket_id = 'payment-receipts' AND public.has_role(auth.uid(), public.current_user_tenant(), 'admin'));

CREATE POLICY "read own receipts" ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'payment-receipts' AND EXISTS (
    SELECT 1 FROM public.payments p
    JOIN public.invoices i ON i.id = p.invoice_id
    WHERE p.receipt_path = storage.objects.name AND (
      i.student_id = auth.uid() OR public.is_parent_of(auth.uid(), i.student_id)
    )
  )
);
