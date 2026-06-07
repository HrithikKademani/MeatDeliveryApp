-- ============================================================
-- PRODUCTION RECOVERY SCRIPT
-- ============================================================

-- 1. FIX ORDERS TABLE SCHEMA
-- Add delivery_location column if it doesn't exist to support persistent tracking
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_location jsonb;

-- 2. RESET & FIX RLS POLICIES FOR ORDERS
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Drop all existing doubtful policies
DROP POLICY IF EXISTS "Public orders are viewable by everyone" ON public.orders;
DROP POLICY IF EXISTS "Users can view their own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can insert their own orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can view all orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can update any order" ON public.orders;
DROP POLICY IF EXISTS "Delivery Boys can view assigned orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery Boys can update assigned orders" ON public.orders;

-- [POLICY 1] Customers: View OWN orders
CREATE POLICY "Customers can view own orders" ON public.orders
FOR SELECT USING ( auth.uid() = user_id );

-- [POLICY 2] Customers: Insert OWN orders
CREATE POLICY "Customers can insert own orders" ON public.orders
FOR INSERT WITH CHECK ( auth.uid() = user_id );

-- [POLICY 3] Admins: View ALL orders
-- (Checks if user is admin in profiles table)
CREATE POLICY "Admins can view all orders" ON public.orders
FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- [POLICY 4] Admins: Update ALL orders (Assign delivery boy, change status)
CREATE POLICY "Admins can update all orders" ON public.orders
FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- [POLICY 5] Delivery Boys: View ASSIGNED orders
CREATE POLICY "Delivery Boys can view assigned orders" ON public.orders
FOR SELECT USING ( delivery_boy_id = auth.uid() );

-- [POLICY 6] Delivery Boys: Update ASSIGNED orders (Status, Location)
CREATE POLICY "Delivery Boys can update assigned orders" ON public.orders
FOR UPDATE USING ( delivery_boy_id = auth.uid() );


-- 3. FIX ADDRESSES TABLE POLICIES (Fix "Failed to add address")
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert their own addresses" ON public.addresses;
drop policy if exists "Users can view their own addresses." on public.addresses;
drop policy if exists "Users can update their own addresses." on public.addresses;
drop policy if exists "Users can delete their own addresses." on public.addresses;

CREATE POLICY "Users can manage own addresses" ON public.addresses
FOR ALL USING ( auth.uid() = user_id ) WITH CHECK ( auth.uid() = user_id );

-- 4. FIX PROFILES TABLE (Ensure readable)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);

-- 5. FIX PRODUCTS TABLE (Ensure readable)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public products are viewable by everyone." ON public.products;
CREATE POLICY "Public products are viewable by everyone" ON public.products FOR SELECT USING (true);
