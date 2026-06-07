-- ============================================================
-- FIX INFINITE RECURSION IN PROFILES RLS
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================================

-- Step 1: Drop ALL policies on profiles to start clean
-- (This is safer than trying to patch individual ones)
DO $$ DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies WHERE tablename = 'profiles'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.profiles', pol.policyname);
        RAISE NOTICE 'Dropped policy: %', pol.policyname;
    END LOOP;
END $$;

-- Step 2: Create a SECURITY DEFINER helper function.
-- SECURITY DEFINER = runs as the function OWNER (postgres/service role),
-- which has BYPASSRLS → no RLS applied → no infinite recursion.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
$$;

-- Step 3: Recreate all policies correctly.
-- Multiple permissive SELECT policies are OR'd by Postgres automatically.

-- Users can always read their OWN profile
CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

-- Admins can read ALL profiles (uses SECURITY DEFINER — no recursion)
CREATE POLICY "Admins can read all profiles"
  ON public.profiles FOR SELECT
  USING (public.is_admin());

-- Users can update their OWN profile
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Admins can update ANY profile (for role management)
CREATE POLICY "Admins can update any profile"
  ON public.profiles FOR UPDATE
  USING (public.is_admin());

-- Users can insert their OWN profile (needed for client-side upsert on signup)
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Admins can delete ANY profile
CREATE POLICY "Admins can delete any profile"
  ON public.profiles FOR DELETE
  USING (public.is_admin());

-- Make sure RLS is actually enabled
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- Step 4: Verify — confirm policies are created and no recursion
-- ============================================================
SELECT
    policyname,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY cmd, policyname;
