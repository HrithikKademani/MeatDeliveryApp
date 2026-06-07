-- ============================================================
-- COMPREHENSIVE FIX - NADEEM BEEF CENTRE (Supabase)
-- ============================================================

-- 1. Helper Function for Admin Check (Security Definer to avoid recursion)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Clean up Policies on Profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile." ON public.profiles;

CREATE POLICY "Public profiles are viewable by everyone" 
ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can update their own profile" 
ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- 3. Fix ORDERS Table (Add missing columns if they don't exist)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='subtotal') THEN
        ALTER TABLE public.orders ADD COLUMN subtotal numeric;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='delivery_charge') THEN
        ALTER TABLE public.orders ADD COLUMN delivery_charge numeric DEFAULT 0;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='discount') THEN
        ALTER TABLE public.orders ADD COLUMN discount numeric DEFAULT 0;
    END IF;
END $$;

-- Change order_status to TEXT to avoid rigid Enum issues
ALTER TABLE public.orders ALTER COLUMN order_status TYPE text;

-- 4. Ensure ORDER_ITEMS table exists
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  order_id uuid REFERENCES public.orders ON DELETE CASCADE NOT NULL,
  variation_id uuid REFERENCES public.product_variations,
  product_name text,
  quantity int DEFAULT 1,
  price numeric,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Clean up Policies on Orders
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can view their own orders." ON public.orders;
DROP POLICY IF EXISTS "Users can insert their own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can insert their own orders." ON public.orders;
DROP POLICY IF EXISTS "Users can update their own orders" ON public.orders;
DROP POLICY IF EXISTS "Admins full access orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery manage assigned orders" ON public.orders;
DROP POLICY IF EXISTS "Customers view own orders" ON public.orders;
DROP POLICY IF EXISTS "Customers insert own orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery update assigned status" ON public.orders;

-- [A] CUSTOMERS: View & Insert own orders
CREATE POLICY "Customers view own orders" ON public.orders
FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Customers insert own orders" ON public.orders
FOR INSERT WITH CHECK (auth.uid() = user_id);

-- [B] ADMINS: Full access to all orders
CREATE POLICY "Admins full access orders" ON public.orders
FOR ALL USING (public.is_admin());

-- [C] DELIVERY BOYS: View and update status of assigned orders
CREATE POLICY "Delivery manage assigned orders" ON public.orders
FOR SELECT USING (delivery_boy_id = auth.uid());

CREATE POLICY "Delivery update assigned status" ON public.orders
FOR UPDATE USING (delivery_boy_id = auth.uid())
WITH CHECK (delivery_boy_id = auth.uid());

-- 6. Clean up Policies on Order Items
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own order items" ON public.order_items;
DROP POLICY IF EXISTS "Users can insert order items" ON public.order_items;
DROP POLICY IF EXISTS "Admins view all items" ON public.order_items;
DROP POLICY IF EXISTS "Customers view own items" ON public.order_items;
DROP POLICY IF EXISTS "Owners view order items" ON public.order_items;
DROP POLICY IF EXISTS "Admins view all order items" ON public.order_items;
DROP POLICY IF EXISTS "System insert order items" ON public.order_items;

CREATE POLICY "Owners view order items" ON public.order_items
FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders WHERE orders.id = order_items.order_id AND orders.user_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM public.orders WHERE orders.id = order_items.order_id AND orders.delivery_boy_id = auth.uid())
);

CREATE POLICY "Admins view all order items" ON public.order_items
FOR SELECT USING (public.is_admin());

CREATE POLICY "System insert order items" ON public.order_items
FOR INSERT WITH CHECK (true);

-- 7. Fix addresses access for Admin
DROP POLICY IF EXISTS "Admins view all addresses" ON public.addresses;
CREATE POLICY "Admins view all addresses" ON public.addresses
FOR SELECT USING (public.is_admin());

-- 8. Ensure coupons are viewable
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public view coupons" ON public.coupons;
CREATE POLICY "Public view coupons" ON public.coupons FOR SELECT USING (true);
