-- FIX: Address Deletion Issue
-- This script ensures customers can delete their own addresses
-- AND handles the foreign key constraint from orders table

-- Step 1: Drop ALL existing address policies to avoid conflicts
DROP POLICY IF EXISTS "Users can insert their own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can view their own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can update their own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can delete their own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Customers manage own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Admins view all addresses" ON public.addresses;
DROP POLICY IF EXISTS "Delivery view assigned addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can manage own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Users can view their own addresses." ON public.addresses;
DROP POLICY IF EXISTS "Users can update their own addresses." ON public.addresses;
DROP POLICY IF EXISTS "Users can delete their own addresses." ON public.addresses;
DROP POLICY IF EXISTS "Customers full access to own addresses" ON public.addresses;
DROP POLICY IF EXISTS "Delivery boys view assigned order addresses" ON public.addresses;

-- Step 2: Fix the foreign key constraint on orders table
-- Change from RESTRICT (default) to SET NULL so deleting address doesn't fail
ALTER TABLE public.orders 
DROP CONSTRAINT IF EXISTS orders_address_id_fkey;

ALTER TABLE public.orders 
ADD CONSTRAINT orders_address_id_fkey 
FOREIGN KEY (address_id) 
REFERENCES public.addresses(id) 
ON DELETE SET NULL;

-- Step 3: Enable RLS
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

-- Step 4: Create comprehensive policy for customers (ALL operations)
CREATE POLICY "Customers full access to own addresses" 
ON public.addresses
FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Step 5: Create admin view policy
CREATE POLICY "Admins view all addresses" 
ON public.addresses
FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'admin'
    )
);

-- Step 6: Create delivery boy view policy (for assigned orders)
CREATE POLICY "Delivery boys view assigned order addresses" 
ON public.addresses
FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.orders
        WHERE orders.address_id = addresses.id
        AND orders.delivery_boy_id = auth.uid()
    )
);

-- Verify policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE tablename = 'addresses'
ORDER BY policyname;
