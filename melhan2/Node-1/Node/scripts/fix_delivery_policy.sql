-- Allow Delivery Boys to view orders assigned to them
DROP POLICY IF EXISTS "Delivery Boys can view assigned orders" ON public.orders;
CREATE POLICY "Delivery Boys can view assigned orders" ON public.orders FOR SELECT USING ( delivery_boy_id = auth.uid() );

-- Update Admin policy to ensure they can see everything (Redundant check but good for safety)
DROP POLICY IF EXISTS "Admins can view all orders" ON public.orders;
CREATE POLICY "Admins can view all orders" ON public.orders FOR SELECT
USING ( EXISTS ( SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin' ) );

-- Allow Delivery Boys to update status of assigned orders
DROP POLICY IF EXISTS "Delivery Boys can update assigned orders" ON public.orders;
CREATE POLICY "Delivery Boys can update assigned orders" ON public.orders FOR UPDATE
USING ( delivery_boy_id = auth.uid() )
WITH CHECK ( delivery_boy_id = auth.uid() );
