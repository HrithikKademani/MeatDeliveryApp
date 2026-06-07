
-- Enable RLS just in case
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to avoid conflicts (if names match)
DROP POLICY IF EXISTS "Users can view their own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can insert their own orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can view all orders" ON public.orders;

-- 1. Users can view their own orders
CREATE POLICY "Users can view their own orders"
ON public.orders FOR SELECT
USING ( auth.uid() = user_id );

-- 2. Users can insert their own orders
CREATE POLICY "Users can insert their own orders"
ON public.orders FOR INSERT
WITH CHECK ( auth.uid() = user_id );

-- 3. Admins can view all orders (Optional, if we have a way to identify admins via RLS. 
-- For now, backend might need to use service_role for admin listing if RLS blocks. 
-- BUT we already refactored backend to use specific user token. 
-- If user is admin in 'profiles', how does RLS know?
-- Complex. For now, ensure CUSTOMERS can see their orders.)

-- 4. Allow UPDATE for payment/status?
DROP POLICY IF EXISTS "Users can update their own orders" ON public.orders;
CREATE POLICY "Users can update their own orders"
ON public.orders FOR UPDATE
USING ( auth.uid() = user_id );
