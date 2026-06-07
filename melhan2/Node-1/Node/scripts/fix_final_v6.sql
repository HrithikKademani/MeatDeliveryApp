-- ============================================================
-- MASTER FIX V6 (Nuclear Option - Unblock Admins)
-- ============================================================

-- This script uses a more robust way to define admin permissions
-- that avoids recursion and handles UPDATE properly.

-- 1. Create a helper function to check admin status with security definer
-- (This bypasses the need for the admin to have 'select' access on profiles to check their own role)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 2. RE-APPLY ORDER POLICIES
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins full access orders" ON public.orders;
DROP POLICY IF EXISTS "Customers manage own orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery manage assigned orders" ON public.orders;
DROP POLICY IF EXISTS "Admins update all orders" ON public.orders;

-- [POLICY A] CUSTOMERS
CREATE POLICY "Customers manage own orders" ON public.orders
FOR ALL USING ( auth.uid() = user_id );

-- [POLICY B] ADMINS (NUCLEAR)
-- We use the helper function to ensure it's fast and reliable
CREATE POLICY "Admins full access orders" ON public.orders
FOR ALL TO authenticated
USING ( public.is_admin() )
WITH CHECK ( public.is_admin() );

-- [POLICY C] DELIVERY BOYS
CREATE POLICY "Delivery manage assigned orders" ON public.orders
FOR ALL TO authenticated
USING ( delivery_boy_id = auth.uid() )
WITH CHECK ( delivery_boy_id = auth.uid() );


-- 3. RE-APPLY ADDRESS POLICIES
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins view all addresses" ON public.addresses;
DROP POLICY IF EXISTS "Customers manage own addresses" ON public.addresses;

CREATE POLICY "Customers manage own addresses" ON public.addresses
FOR ALL USING ( auth.uid() = user_id );

CREATE POLICY "Admins view all addresses" ON public.addresses
FOR SELECT USING ( public.is_admin() );

-- 4. RE-APPLY ORDER ITEMS POLICIES
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins view all items" ON public.order_items;
DROP POLICY IF EXISTS "Customers view own items" ON public.order_items;

CREATE POLICY "Customers view own items" ON public.order_items
FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders WHERE orders.id = order_items.order_id AND orders.user_id = auth.uid())
);

CREATE POLICY "Admins view all items" ON public.order_items
FOR SELECT USING ( public.is_admin() );

-- 5. FINAL CHECK ON PROFILES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
