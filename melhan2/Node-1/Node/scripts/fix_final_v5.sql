-- ============================================================
-- MASTER FIX V5 (Comprehensive RLS & Visibility)
-- ============================================================

-- 1. ORDERS TABLE RLS
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Drop all existing policies to start fresh
DROP POLICY IF EXISTS "Users can view their own orders." ON public.orders;
DROP POLICY IF EXISTS "Users can insert their own orders." ON public.orders;
DROP POLICY IF EXISTS "Admins can update all orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can update any order" ON public.orders;
DROP POLICY IF EXISTS "Admins update all orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery Boys update assigned orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery Boys can update assigned orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can view all orders" ON public.orders;
DROP POLICY IF EXISTS "Delivery Boys can view assigned" ON public.orders;

-- [A] Customers: CRUD own orders
CREATE POLICY "Customers manage own orders" ON public.orders
FOR ALL USING ( auth.uid() = user_id );

-- [B] Admins: View and Update ALL
CREATE POLICY "Admins full access orders" ON public.orders
FOR ALL USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- [C] Delivery Boys: View and Update ASSIGNED
CREATE POLICY "Delivery manage assigned orders" ON public.orders
FOR ALL USING ( delivery_boy_id = auth.uid() );


-- 2. ADDRESSES TABLE RLS
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers manage own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Admins view all addresses" ON public.addresses;
DROP POLICY IF EXISTS "Delivery view assigned addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can manage own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can view their own addresses." ON public.addresses;

CREATE POLICY "Customers manage own addresses" ON public.addresses
FOR ALL USING ( auth.uid() = user_id );

CREATE POLICY "Admins view all addresses" ON public.addresses
FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

CREATE POLICY "Delivery view assigned addresses" ON public.addresses
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.orders 
        WHERE orders.address_id = addresses.id 
        AND orders.delivery_boy_id = auth.uid()
    )
);


-- 3. ORDER ITEMS RLS
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers view own items" ON public.order_items;
DROP POLICY IF EXISTS "Admins view all items" ON public.order_items;
DROP POLICY IF EXISTS "Delivery view assigned items" ON public.order_items;
DROP POLICY IF EXISTS "Users can view their own order items" ON public.order_items;

CREATE POLICY "Customers view own items" ON public.order_items
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = order_items.order_id
        AND orders.user_id = auth.uid()
    )
);

CREATE POLICY "Admins view all items" ON public.order_items
FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

CREATE POLICY "Delivery view assigned items" ON public.order_items
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = order_items.order_id
        AND orders.delivery_boy_id = auth.uid()
    )
);

-- 4. PROFILES RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
