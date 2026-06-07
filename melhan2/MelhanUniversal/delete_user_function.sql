-- ================================================================
-- CLEAN USER DELETE — FIX SCHEMA + CASCADE
-- Run this in Supabase Dashboard → SQL Editor
-- ================================================================
-- Root cause: order_live_location.order_id is TEXT instead of UUID.
-- Fix: convert the column type, then all FK cascades work perfectly.
-- Result: ONE delete from auth.users cleans up EVERYTHING.
-- ================================================================

-- ── Step 1: Fix the bad column type ─────────────────────────────
-- order_live_location.order_id should be UUID (same as orders.id)
-- Remove null/empty rows first so the cast succeeds
DELETE FROM public.order_live_location
WHERE order_id IS NULL OR TRIM(order_id::text) = '';

-- Convert TEXT → UUID
ALTER TABLE public.order_live_location
  ALTER COLUMN order_id TYPE UUID USING order_id::UUID;

-- ── Step 2: Set up all CASCADE foreign keys ──────────────────────
-- profiles → auth.users
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_id_fkey
    FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- addresses → auth.users
ALTER TABLE public.addresses
  DROP CONSTRAINT IF EXISTS addresses_user_id_fkey;
ALTER TABLE public.addresses
  ADD CONSTRAINT addresses_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- cart → auth.users
ALTER TABLE public.cart
  DROP CONSTRAINT IF EXISTS cart_user_id_fkey; 
ALTER TABLE public.cart
  ADD CONSTRAINT cart_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- orders → auth.users (CASCADE — delete all orders with the user)
ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_user_id_fkey;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- order_items → orders (CASCADE)
ALTER TABLE public.order_items
  DROP CONSTRAINT IF EXISTS order_items_order_id_fkey;
ALTER TABLE public.order_items
  ADD CONSTRAINT order_items_order_id_fkey
    FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

-- order_live_location → orders (CASCADE — now works because order_id is UUID)
ALTER TABLE public.order_live_location
  DROP CONSTRAINT IF EXISTS order_live_location_order_id_fkey;
ALTER TABLE public.order_live_location
  ADD CONSTRAINT order_live_location_order_id_fkey
    FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;

-- ── Step 3: Grant auth.users access to postgres ─────────────────
GRANT ALL ON auth.users TO postgres;

-- ── Step 4: Clean simple RPC — one delete, everything cascades ──
DROP FUNCTION IF EXISTS public.delete_user_completely(UUID);
DROP FUNCTION IF EXISTS public.delete_user_by_id(UUID);

CREATE OR REPLACE FUNCTION public.delete_user_completely(target_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_caller_role TEXT;
    v_deleted     INTEGER := 0;
BEGIN
    -- Admin check
    SELECT role INTO v_caller_role
    FROM public.profiles
    WHERE id = auth.uid();

    IF v_caller_role IS DISTINCT FROM 'admin' THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', format('Unauthorized — role: %s', COALESCE(v_caller_role, 'unknown'))
        );
    END IF;

    -- ONE delete — CASCADE handles everything automatically:
    -- profiles, addresses, cart, orders, order_items, order_live_location
    DELETE FROM auth.users WHERE id = target_user_id;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;

    IF v_deleted = 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'User not found');
    END IF;

    RETURN jsonb_build_object('success', true);

EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM, 'state', SQLSTATE);
END;
$$;

ALTER FUNCTION public.delete_user_completely(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.delete_user_completely(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_user_completely(UUID) TO authenticated;

-- ── Step 5: Verify ───────────────────────────────────────────────
SELECT routine_name, security_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name = 'delete_user_completely';
