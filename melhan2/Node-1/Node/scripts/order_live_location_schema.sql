-- PHASE 1: GPS DATA FLOW - order_live_location TABLE
-- Run this in Supabase SQL Editor

-- Drop existing delivery_locations table if it exists (old name)
DROP TABLE IF EXISTS delivery_locations;

-- Create order_live_location table with UUID to match orders.id
CREATE TABLE IF NOT EXISTS order_live_location (
  order_id uuid PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  driver_id uuid REFERENCES auth.users(id),
  lat float8 NOT NULL,
  lng float8 NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE order_live_location ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Enable read access for all users" ON order_live_location;
DROP POLICY IF EXISTS "Enable insert/update for all users" ON order_live_location;

-- Allow anyone to read (Admin, Customer, Delivery Boy can all see locations)
CREATE POLICY "Enable read access for all users"
  ON order_live_location FOR SELECT
  USING (true);

-- Allow anyone to insert/update (Delivery Boy will upsert their location)
CREATE POLICY "Enable insert/update for all users"
  ON order_live_location FOR ALL
  USING (true)
  WITH CHECK (true);

-- Enable Realtime for this table (only if not already added)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND tablename = 'order_live_location'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE order_live_location;
  END IF;
END $$;

-- Verify table was created
SELECT 
  table_name, 
  column_name, 
  data_type 
FROM information_schema.columns 
WHERE table_name = 'order_live_location'
ORDER BY ordinal_position;
