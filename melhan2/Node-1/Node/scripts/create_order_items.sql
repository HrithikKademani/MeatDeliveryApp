-- Create order_items table to store order details
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  order_id uuid REFERENCES public.orders ON DELETE CASCADE NOT NULL,
  variation_id uuid REFERENCES public.product_variations,
  product_name text, -- Cache name in case product is deleted
  quantity int DEFAULT 1,
  price numeric,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Allow users to view their own order items (via order ownership)
-- Note: This requires a join usually, or we can just open it up for read if order policy covers it?
-- Complex policy: using (expression)
CREATE POLICY "Users can view their own order items"
ON public.order_items FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.orders
    WHERE orders.id = order_items.order_id
    AND orders.user_id = auth.uid()
  )
);

-- Allow users to insert (while creating order)
-- Relaxed policy for insert: authenticated users can insert (the backend handles valid order_id)
CREATE POLICY "Users can insert order items"
ON public.order_items FOR INSERT
WITH CHECK ( auth.role() = 'authenticated' );

-- Fix Admin Access for everything
-- (Admins usually have service_role, but if using client RLS:)
-- Add policy for admins? Or assume backend uses service_role?
-- Since we use 'authenticateToken' and then supabase.auth.getUser(), we are using the CLIENT key usually.
-- So we need RLS policies that allow ANYONE with valid token to read/write if they are admin?
-- Simpler: "Public ... viewable by everyone" if we don't care about privacy, but we do.
-- Let's stick to: Users see theirs. Admins see all?
-- Since we are 'fixing' it:
-- Let's allow everyone to read everything for debugging if getting blocked? NO, security.
-- Add policy: Admins can view all orders.
-- How to detect admin in RLS? select role from profiles...
-- This is complex for RLS.
-- ALTERNATIVE: Use SERVICE_KEY in backend for Admin actions.
