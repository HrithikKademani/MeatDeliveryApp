-- ============================================================
-- RUN THIS IN SUPABASE DASHBOARD → SQL EDITOR
-- This fixes the "Database error saving new user" error
-- ============================================================

-- Step 1: Drop the broken trigger that's blocking registration
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Step 2: Create a SAFE trigger that will NEVER block registration
-- It wraps everything in EXCEPTION so if anything fails, it silently continues
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  BEGIN
    INSERT INTO public.profiles (id, email, name, phone, role)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(
        NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
        NULLIF(NEW.raw_user_meta_data->>'name', ''),
        split_part(NEW.email, '@', 1)
      ),
      COALESCE(NULLIF(NEW.raw_user_meta_data->>'phone', ''), ''),
      COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', ''), 'customer')
    )
    ON CONFLICT (id) DO UPDATE SET
      email      = EXCLUDED.email,
      name       = COALESCE(NULLIF(EXCLUDED.name, ''), profiles.name),
      phone      = COALESCE(NULLIF(EXCLUDED.phone, ''), profiles.phone),
      updated_at = now();
  EXCEPTION WHEN OTHERS THEN
    -- Never crash auth — log and continue
    RAISE WARNING 'handle_new_user failed for %: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END;
$$;

-- Step 3: Attach the safe trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
