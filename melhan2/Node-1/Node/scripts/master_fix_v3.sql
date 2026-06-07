-- ============================================================
-- MASTER RECOVERY SCRIPT V3 (Guaranteed Safety)
-- ============================================================

-- 1. ORDERS TABLE
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_location jsonb;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Drop ALL potential policy names for Orders to avoid conflicts
DROP POLICY IF EXISTS "Customers can view own orders" ON public.orders;
DROP POLICY IF EXISTS "Customers can insert own orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can view all orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can update all orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery Boys can view assigned orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery Boys can update assigned orders" ON public.orders;
DROP POLICY IF EXISTS "Users can view their own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can insert their own orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can update any order" ON public.orders;

-- Re-create Correct Policies
CREATE POLICY "Customers can view own orders" ON public.orders
FOR SELECT USING ( auth.uid() = user_id );

CREATE POLICY "Customers can insert own orders" ON public.orders
FOR INSERT WITH CHECK ( auth.uid() = user_id );

CREATE POLICY "Admins can view all orders" ON public.orders
FOR SELECT USING ( EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin') );

CREATE POLICY "Admins can update all orders" ON public.orders
FOR UPDATE USING ( EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin') );

CREATE POLICY "Delivery Boys can view assigned orders" ON public.orders
FOR SELECT USING ( delivery_boy_id = auth.uid() );

CREATE POLICY "Delivery Boys can update assigned orders" ON public.orders
FOR UPDATE USING ( delivery_boy_id = auth.uid() );


-- 2. ORDER ITEMS TABLE (Critical for Viewing Order Details)
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Drop ALL potential policy names for Order Items
DROP POLICY IF EXISTS "Customers can view own order items" ON public.order_items;
DROP POLICY IF EXISTS "Admins can view all order items" ON public.order_items;
DROP POLICY IF EXISTS "Delivery Boys can view assigned order items" ON public.order_items;
DROP POLICY IF EXISTS "Users can view own order items" ON public.order_items;

-- Re-create Correct Policies
CREATE POLICY "Customers can view own order items" ON public.order_items
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = order_items.order_id
        AND orders.user_id = auth.uid()
    )
);

CREATE POLICY "Admins can view all order items" ON public.order_items
FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

CREATE POLICY "Delivery Boys can view assigned order items" ON public.order_items
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = order_items.order_id
        AND orders.delivery_boy_id = auth.uid()
    )
);


-- 3. ADDRESSES TABLE
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

-- Drop ALL potential policy names for Addresses
DROP POLICY IF EXISTS "Users can manage own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can insert their own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can view their own addresses." ON public.addresses;
DROP POLICY IF EXISTS "Users can update their own addresses." ON public.addresses;
DROP POLICY IF EXISTS "Users can delete their own addresses." ON public.addresses;

-- Re-create Correct Policy
CREATE POLICY "Users can manage own addresses" ON public.addresses
FOR ALL USING ( auth.uid() = user_id ) WITH CHECK ( auth.uid() = user_id );


-- 4. UTILITY (Optional but helpful)
-- Ensure 'customer' role is assigned to new users to prevent access issues
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, role)
  VALUES (new.id, new.email, new.raw_user_meta_data->>'name', 'customer');
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
