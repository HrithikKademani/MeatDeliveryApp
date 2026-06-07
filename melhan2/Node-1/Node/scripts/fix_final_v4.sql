-- ============================================================
-- MASTER FIX V4 (Fixes "Null Data" & "Permissions")
-- ============================================================

-- 1. FIX ADDRESSES (Allow Admins & Delivery to view Customer Addresses)
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

-- Drop all restrictive policies
DROP POLICY IF EXISTS "Users can manage own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can insert their own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can view their own addresses." ON public.addresses;

-- [POLICY A] Customers: Manage OWN addresses
CREATE POLICY "Customers manage own addresses" ON public.addresses
FOR ALL USING ( auth.uid() = user_id );

-- [POLICY B] Admins: View ALL addresses
CREATE POLICY "Admins view all addresses" ON public.addresses
FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- [POLICY C] Delivery Boys: View addresses for ASSIGNED orders
CREATE POLICY "Delivery view assigned addresses" ON public.addresses
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.orders 
        WHERE orders.address_id = addresses.id 
        AND orders.delivery_boy_id = auth.uid()
    )
);


-- 2. FIX ORDER ITEMS (Allow Admins & Delivery to view Items)
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers can view own order items" ON public.order_items;
DROP POLICY IF EXISTS "Admins can view all order items" ON public.order_items;
DROP POLICY IF EXISTS "Delivery Boys can view assigned order items" ON public.order_items;

-- [POLICY A] Customers
CREATE POLICY "Customers view own items" ON public.order_items
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = order_items.order_id
        AND orders.user_id = auth.uid()
    )
);

-- [POLICY B] Admins
CREATE POLICY "Admins view all items" ON public.order_items
FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- [POLICY C] Delivery Boys
CREATE POLICY "Delivery view assigned items" ON public.order_items
FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.id = order_items.order_id
        AND orders.delivery_boy_id = auth.uid()
    )
);


-- 3. FIX ORDERS ASSIGNMENT (Allow Admins to UPDATE orders)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can update all orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can update any order" ON public.orders;

CREATE POLICY "Admins update all orders" ON public.orders
FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- Ensure Delivery Boys can Update Status
DROP POLICY IF EXISTS "Delivery Boys can update assigned orders" ON public.orders;
CREATE POLICY "Delivery Boys update assigned orders" ON public.orders
FOR UPDATE USING ( delivery_boy_id = auth.uid() );


-- 4. FIX PROFILES (Public Read)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
