
-- 1. Create order_items table (was missing)
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  order_id uuid REFERENCES public.orders ON DELETE CASCADE NOT NULL,
  variation_id uuid REFERENCES public.product_variations,
  product_name text,
  quantity int DEFAULT 1,
  price numeric,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Enable RLS on order_items
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- 3. Policies for order_items
CREATE POLICY "Users can view their own order items"
ON public.order_items FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.orders
    WHERE orders.id = order_items.order_id
    AND orders.user_id = auth.uid()
  )
);

CREATE POLICY "Users can insert order items"
ON public.order_items FOR INSERT
WITH CHECK ( auth.role() = 'authenticated' );

-- 4. Enable RLS on orders (Ensure it's on)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- 5. Policies for orders (Fix "No orders found" issue)
DROP POLICY IF EXISTS "Users can view their own orders" ON public.orders;
CREATE POLICY "Users can view their own orders"
ON public.orders FOR SELECT
USING ( auth.uid() = user_id );

DROP POLICY IF EXISTS "Users can insert their own orders" ON public.orders;
CREATE POLICY "Users can insert their own orders"
ON public.orders FOR INSERT
WITH CHECK ( auth.uid() = user_id );

-- 7. Allow Admins to UPDATE orders (Assign Rider, Change Status)
DROP POLICY IF EXISTS "Admins can update any order" ON public.orders;
CREATE POLICY "Admins can update any order" ON public.orders FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- 8. Allow Admins to VIEW all orders (if not covered by previous logic or if using service role backend logic)
-- Note: 'Users can view their own orders' is restrictive. We need 'Admins can view ALL'.
DROP POLICY IF EXISTS "Admins can view all orders" ON public.orders;
CREATE POLICY "Admins can view all orders" ON public.orders FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- 6. Allow profiles to be auto-created (Optional, helps with "Error sending confirmation email" if we could triggers, but manual is safer)
-- (Skipping trigger to avoid complexity)
