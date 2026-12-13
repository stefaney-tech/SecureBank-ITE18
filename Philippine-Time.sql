-- SecureBank 10-minute build. Existing timestamp values must represent UTC.
-- Run once in pgAdmin while the app is stopped. Back up first.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL TIME ZONE 'UTC';
DO $migration$
DECLARE
  target record;
  datatype text;
BEGIN
  IF current_database() <> 'securebank' THEN
    RAISE EXCEPTION 'Select the securebank database first';
  END IF;
  FOR target IN SELECT * FROM (VALUES
    ('users','createdAt'),
    ('users','updatedAt'),
    ('accounts','createdAt'),
    ('transactions','createdAt'),
    ('ledger_entries','createdAt'),
    ('withdrawal_logs','createdAt'),
    ('maker_checker_requests','createdAt'),
    ('Loan','due'),
    ('Loan','created'),
    ('Audit','timestamp'),
    ('bank_sessions','created_at'),
    ('bank_sessions','last_active_at'),
    ('bank_sessions','expires_at'),
    ('bank_sessions','revoked_at')
  ) AS fields(tbl,col) LOOP
    SELECT data_type INTO datatype FROM information_schema.columns
    WHERE table_schema='public' AND table_name=target.tbl AND column_name=target.col;
    IF datatype='timestamp without time zone' THEN
      EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I TYPE timestamptz(3) USING %I AT TIME ZONE %L', target.tbl,target.col,target.col,'UTC');
    ELSIF datatype IS DISTINCT FROM 'timestamp with time zone' THEN
      RAISE EXCEPTION 'Unexpected or missing column %.%',target.tbl,target.col;
    END IF;
  END LOOP;
END
$migration$;
ALTER DATABASE securebank SET timezone TO 'Asia/Manila';
COMMIT;
SET TIME ZONE 'Asia/Manila';
SELECT current_setting('TimeZone') AS timezone, id, balance, "createdAt" FROM public.accounts ORDER BY id;
