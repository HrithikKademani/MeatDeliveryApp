-- ============================================================
-- FINAL RECOVERY SCRIPT V2 (Fixes "Policy Already Exists" Error)
-- ============================================================

-- 1. FIX ORDERS SCHEMA
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_location jsonb;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- 2. RESET POLICIES (DROP EVERYTHING FIRST)
-- Drop policies by the EXACT names we are about to create to avoid conflicts
DROP POLICY IF EXISTS "Customers can view own orders" ON public.orders;
DROP POLICY IF EXISTS "Customers can insert own orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can view all orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can update all orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery Boys can view assigned orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery Boys can update assigned orders" ON public.orders;

-- Also drop potential old names to clean up
DROP POLICY IF EXISTS "Users can view their own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can insert their own orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can update any order" ON public.orders;


-- 3. CREATE POLICIES

-- [POLICY 1] Customers: View OWN orders
CREATE POLICY "Customers can view own orders" ON public.orders
FOR SELECT USING ( auth.uid() = user_id );

-- [POLICY 2] Customers: Insert OWN orders
CREATE POLICY "Customers can insert own orders" ON public.orders
FOR INSERT WITH CHECK ( auth.uid() = user_id );

-- [POLICY 3] Admins: View ALL orders
CREATE POLICY "Admins can view all orders" ON public.orders
FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- [POLICY 4] Admins: Update ALL orders
CREATE POLICY "Admins can update all orders" ON public.orders
FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- [POLICY 5] Delivery Boys: View ASSIGNED orders
CREATE POLICY "Delivery Boys can view assigned orders" ON public.orders
FOR SELECT USING ( delivery_boy_id = auth.uid() );

-- [POLICY 6] Delivery Boys: Update ASSIGNED orders
CREATE POLICY "Delivery Boys can update assigned orders" ON public.orders
FOR UPDATE USING ( delivery_boy_id = auth.uid() );


-- 4. FIX ADDRESSES POLICIES
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

-- Drop exact name we use
DROP POLICY IF EXISTS "Users can manage own addresses" ON public.addresses;

-- Drop potential old names
DROP POLICY IF EXISTS "Users can insert their own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can view their own addresses." ON public.addresses;
DROP POLICY IF EXISTS "Users can update their own addresses." ON public.addresses;
DROP POLICY IF EXISTS "Users can delete their own addresses." ON public.addresses;

-- Create new unified policy
CREATE POLICY "Users can manage own addresses" ON public.addresses
FOR ALL USING ( auth.uid() = user_id ) WITH CHECK ( auth.uid() = user_id );


-- 5. FIX PUBLIC TABLES (Profiles & Products)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles; -- Handle trailing dot variation
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public products are viewable by everyone" ON public.products;
DROP POLICY IF EXISTS "Public products are viewable by everyone." ON public.products;
CREATE POLICY "Public products are viewable by everyone" ON public.products FOR SELECT USING (true);
