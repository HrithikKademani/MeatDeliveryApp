-- ============================================================
-- FIX: "Database error deleting user" in Supabase Auth
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. Make sure profiles table has ON DELETE CASCADE
-- so deleting from auth.users also removes the profile row
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_id_fkey;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_id_fkey
  FOREIGN KEY (id)
  REFERENCES auth.users(id)
  ON DELETE CASCADE;

-- 2. Make orders not block user deletion (set user_id to NULL on delete)
ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_user_id_fkey;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_user_id_fkey
  FOREIGN KEY (user_id)
  REFERENCES auth.users(id)
  ON DELETE SET NULL;

-- 3. Make addresses cascade-delete with the user
ALTER TABLE public.addresses
  DROP CONSTRAINT IF EXISTS addresses_user_id_fkey;

ALTER TABLE public.addresses
  ADD CONSTRAINT addresses_user_id_fkey
  FOREIGN KEY (user_id)
  REFERENCES auth.users(id)
  ON DELETE CASCADE;

-- 4. Create a helper RPC function that admins can call to delete a user
-- This runs with SECURITY DEFINER so it has elevated permissions
CREATE OR REPLACE FUNCTION public.delete_user_by_id(target_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Delete related data first
  DELETE FROM public.addresses WHERE user_id = target_user_id;
  DELETE FROM public.orders WHERE user_id = target_user_id;
  DELETE FROM public.profiles WHERE id = target_user_id;
  -- Delete from auth (requires SECURITY DEFINER with superuser grant)
  DELETE FROM auth.users WHERE id = target_user_id;
END;
$$;

-- Grant execute permission to authenticated users (admin role should be checked in app logic)
GRANT EXECUTE ON FUNCTION public.delete_user_by_id(UUID) TO authenticated;

-- ============================================================
-- ALSO: Fix profile trigger to ensure name is always saved
-- This trigger fires after a new user signs up and creates/updates their profile
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, phone, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'customer')
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = COALESCE(EXCLUDED.name, profiles.name),
    phone = COALESCE(NULLIF(EXCLUDED.phone, ''), profiles.phone),
    updated_at = now();
  RETURN NEW;
END;
$$;

-- Attach the trigger if it doesn't exist
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
