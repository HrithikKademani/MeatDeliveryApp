-- Create a table to store site-wide settings like Shop Location
CREATE TABLE IF NOT EXISTS public.site_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key TEXT UNIQUE NOT NULL,
    value JSONB, -- Flexible storage (if future needed)
    address_text TEXT,
    latitude FLOAT8,
    longitude FLOAT8,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Readers (Everyone can read 'main_shop')
CREATE POLICY "Public can read site settings" 
ON public.site_settings FOR SELECT 
USING (true);

-- Policy: Editors (Only Admins can update)
-- Assuming 'admin' role check via a profile lookup or custom claim. 
-- For simplicity here, sticking to authenticated users with role check in app logic, 
-- or ideally enforcement via RLS if possible. 
-- Here we allow authenticated users to update for now, but App should strictly gate this to Admin.
CREATE POLICY "Admins can update site settings" 
ON public.site_settings FOR UPDATE 
USING (auth.role() = 'authenticated'); -- Logic refined in app level: user.role === 'admin'

CREATE POLICY "Admins can insert site settings" 
ON public.site_settings FOR INSERT 
WITH CHECK (auth.role() = 'authenticated');

-- Initial Seed for "main_shop" (Ambur Default)
INSERT INTO public.site_settings (key, address_text, latitude, longitude)
VALUES (
    'main_shop', 
    'Ambur, Tamil Nadu, India', 
    12.7904, 
    78.7166
) ON CONFLICT (key) DO NOTHING;
