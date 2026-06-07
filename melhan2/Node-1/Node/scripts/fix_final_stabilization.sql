-- ============================================================
-- FINAL STABILIZATION SCRIPT (Fixes Visibility & Items)
-- ============================================================

-- 1. FIX ORDER ITEMS RLS (Critical for viewing orders)
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Drop old policies
DROP POLICY IF EXISTS "Users can view own order items" ON public.order_items;
DROP POLICY IF EXISTS "Admins can view all order items" ON public.order_items;
DROP POLICY IF EXISTS "Delivery Boys can view assigned order items" ON public.order_items;

-- Policy 1: Customers view own items (via join on orders)
CREATE POLICY "Customers can view own order items" ON public.order_items
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = order_items.order_id
        AND orders.user_id = auth.uid()
    )
);

-- Policy 2: Admins view all items
CREATE POLICY "Admins can view all order items" ON public.order_items
FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- Policy 3: Delivery Boys view assigned items
CREATE POLICY "Delivery Boys can view assigned order items" ON public.order_items
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = order_items.order_id
        AND orders.delivery_boy_id = auth.uid()
    )
);

-- 2. ENSURE ORDERS RLS IS PERFECT (Re-apply purely for safety)
-- (We already did this in V2, but let's be 100% sure about the UPDATE check)

DROP POLICY IF EXISTS "Admins can update all orders" ON public.orders;
CREATE POLICY "Admins can update all orders" ON public.orders
FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- 3. FIX PROFILES Insert Trigger (Ensure new users are created as 'customer')
-- (This prevents "User not found" errors on new registration)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role)
  VALUES (new.id, new.email, new.raw_user_meta_data->>'name', 'customer');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
