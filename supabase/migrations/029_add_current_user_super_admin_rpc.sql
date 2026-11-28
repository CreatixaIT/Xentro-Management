-- Migration 029: Add RPC for active Super Admin authorization
-- This migration adds an RPC function to check if the authenticated caller is an active SUPER_ADMIN
-- for use in API route authorization checks

CREATE OR REPLACE FUNCTION public.is_current_user_active_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.is_active_super_admin(auth.uid());
$$;

-- Grant EXECUTE to authenticated
REVOKE ALL ON FUNCTION public.is_current_user_active_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_user_active_super_admin() TO authenticated;
