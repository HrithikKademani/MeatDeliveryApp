-- Enable RLS on addresses table
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;

-- Allow users to insert their own addresses
DROP POLICY IF EXISTS "Users can insert their own addresses" ON public.addresses;
CREATE POLICY "Users can insert their own addresses" ON public.addresses FOR INSERT WITH CHECK ( auth.uid() = user_id );

-- Allow users to view their own addresses
DROP POLICY IF EXISTS "Users can view their own addresses" ON public.addresses;
CREATE POLICY "Users can view their own addresses" ON public.addresses FOR SELECT USING ( auth.uid() = user_id );

-- Allow users to update their own addresses
DROP POLICY IF EXISTS "Users can update their own addresses" ON public.addresses;
CREATE POLICY "Users can update their own addresses" ON public.addresses FOR UPDATE USING ( auth.uid() = user_id );

-- Allow users to delete their own addresses
DROP POLICY IF EXISTS "Users can delete their own addresses" ON public.addresses;
CREATE POLICY "Users can delete their own addresses" ON public.addresses FOR DELETE USING ( auth.uid() = user_id );
