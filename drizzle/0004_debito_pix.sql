DO $$
DECLARE deb uuid; pix uuid;
BEGIN
  SELECT id INTO deb FROM payment_methods WHERE lower(name) IN ('débito', 'debito') LIMIT 1;
  SELECT id INTO pix FROM payment_methods WHERE lower(name) = 'pix' LIMIT 1;
  IF deb IS NULL AND pix IS NOT NULL THEN
    UPDATE payment_methods SET name = 'Débito/Pix' WHERE id = pix;
  ELSIF deb IS NOT NULL AND pix IS NULL THEN
    UPDATE payment_methods SET name = 'Débito/Pix' WHERE id = deb;
  ELSIF deb IS NOT NULL AND pix IS NOT NULL THEN
    UPDATE transactions SET payment_method_id = deb WHERE payment_method_id = pix;
    UPDATE installment_plans SET payment_method_id = deb WHERE payment_method_id = pix;
    UPDATE recurring_items SET payment_method_id = deb WHERE payment_method_id = pix;
    DELETE FROM payment_methods WHERE id = pix;
    UPDATE payment_methods SET name = 'Débito/Pix' WHERE id = deb;
  END IF;
END $$;
