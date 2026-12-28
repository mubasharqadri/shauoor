-- ---------------------------------------------------------------------------
-- Patch: donor / donee extra fields + Case Coordinators register
-- Date: 2026-12-28
--
-- Apply this when a screen reports "The database schema is out of date"
-- (for example the Donees page failing with "Failed to fetch Donee records.").
--
-- Normally `npx drizzle-kit push` does all of this automatically; this file is
-- the manual fallback for hosting panels (phpPgAdmin, pgAdmin, psql, …).
--
-- Every statement is idempotent — running it twice is harmless.
-- ---------------------------------------------------------------------------

BEGIN;

-- Donors: nationality + remarks ---------------------------------------------
ALTER TABLE public.donors
  ADD COLUMN IF NOT EXISTS nationality text DEFAULT 'Pakistani'::text;

ALTER TABLE public.donors
  ADD COLUMN IF NOT EXISTS remarks text DEFAULT ''::text;

-- Donees: mobile, membership date, coordinator link, remarks -----------------
ALTER TABLE public.donees
  ADD COLUMN IF NOT EXISTS mobile text DEFAULT ''::text;

ALTER TABLE public.donees
  ADD COLUMN IF NOT EXISTS membership_date text DEFAULT ''::text;

ALTER TABLE public.donees
  ADD COLUMN IF NOT EXISTS case_coordinator_id integer;

ALTER TABLE public.donees
  ADD COLUMN IF NOT EXISTS remarks text DEFAULT ''::text;

-- Case Coordinators register -------------------------------------------------
CREATE TABLE IF NOT EXISTS public.case_coordinators (
  id serial PRIMARY KEY,
  code text DEFAULT ''::text,
  name text NOT NULL,
  designation text DEFAULT ''::text,
  phone text DEFAULT ''::text,
  mobile text DEFAULT ''::text,
  email text DEFAULT ''::text,
  cnic text DEFAULT ''::text,
  city_id integer,
  address text DEFAULT ''::text,
  active boolean DEFAULT true NOT NULL,
  remarks text DEFAULT ''::text,
  created_at timestamp without time zone DEFAULT now() NOT NULL,
  updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_case_coordinators_name
  ON public.case_coordinators USING btree (name);

CREATE INDEX IF NOT EXISTS idx_case_coordinators_active
  ON public.case_coordinators USING btree (active);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'case_coordinators_city_id_cities_id_fk'
  ) THEN
    ALTER TABLE public.case_coordinators
      ADD CONSTRAINT case_coordinators_city_id_cities_id_fk
      FOREIGN KEY (city_id) REFERENCES public.cities(id) ON DELETE SET NULL;
  END IF;
END
$$;

COMMIT;

-- After applying: reload the ERP and open /donations/donees again.
