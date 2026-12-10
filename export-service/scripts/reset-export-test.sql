-- Operator-requested reset, not a migration. Run only after stopping API/worker/cleanup.
-- Deliberately refuses every database except the separate exports_test database.
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'exports_test' THEN
    RAISE EXCEPTION 'Refusing reset outside exports_test';
  END IF;
END $$;
TRUNCATE TABLE public.export_chunks, public.export_parts,
               public.export_files, public.export_jobs;
COMMIT;
