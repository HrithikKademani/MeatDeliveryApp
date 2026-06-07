-- ================================================================
-- RLS FIX: Allow admins to delete other users' profiles
-- Run this in: Supabase Dashboard → SQL Editor → New Query → Run
-- ================================================================

-- 1. Allow admin role to DELETE any row in profiles table
CREATE POLICY "Admins can delete any profile"
ON profiles
FOR DELETE
TO authenticated
USING (
  (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
);

-- 2. Allow admin role to UPDATE any row in profiles (for role changes, etc.)
-- This may already exist but adding for completeness
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'profiles' AND policyname = 'Admins can update any profile'
  ) THEN
    CREATE POLICY "Admins can update any profile"
    ON profiles
    FOR UPDATE
    TO authenticated
    USING (
      (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
    );
  END IF;
END $$;

-- 3. Allow admin to update order_items variation_id to NULL
--    (needed for product deletion when product has been ordered)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'order_items' AND policyname = 'Admins can update order_items'
  ) THEN
    CREATE POLICY "Admins can update order_items"
    ON order_items
    FOR UPDATE
    TO authenticated
    USING (
      (SELECT role FROM profiles WHERE id = auth.uid()) = 'admin'
    );
  END IF;
END $$;

-- ================================================================
-- VERIFY: After running, you should see new policies in:
-- Supabase Dashboard → Authentication → Policies
-- ================================================================
