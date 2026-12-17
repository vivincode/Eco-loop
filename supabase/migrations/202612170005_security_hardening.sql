-- EcoLoop Security Hardening (Trigger search_path & Function EXECUTE restrictions)
-- Migration: 202612170005_security_hardening.sql

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    NEW.role_verified := OLD.role_verified;
    IF OLD.is_deleted = true AND NEW.is_deleted = false THEN
      RAISE EXCEPTION 'FORBIDDEN: Cannot restore a deleted profile'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
