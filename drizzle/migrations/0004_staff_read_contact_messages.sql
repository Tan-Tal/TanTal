GRANT SELECT ON public.contact_messages TO authenticated;
CREATE POLICY "Staff read contact messages"
  ON public.contact_messages
  FOR SELECT
  TO authenticated
  USING (public.is_staff(auth.uid()));
