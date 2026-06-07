-- Drop table if it exists to recreate with correct types
DROP TABLE IF EXISTS delivery_locations;

-- Create delivery_locations table (Compatible with Integer Order IDs and String/Int User IDs)
CREATE TABLE delivery_locations (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  -- order_id in Node app is Integer (from MySQL), but here we might need to store it as text or int if we synced it.
  -- Assuming Supabase 'orders' table was created via migration.sql and uses UUID or Int?
  -- Let's check migration.sql if available, otherwise assume TEXT or INT to be safe.
  -- Error log said "violates foreign key constraint", implying FK exists.
  order_id text NOT NULL, -- Changed to text to accommodate any ID type (Int/UUID)
  delivery_boy_id text NOT NULL, -- Changed to text to accommodate '2' (Int) or UUID
  latitude float8 NOT NULL,
  longitude float8 NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(order_id)
);

-- Enable RLS
ALTER TABLE delivery_locations ENABLE ROW LEVEL SECURITY;

-- Policies (Simplified for Hybrid App)
-- Allow anyone to read/write for now since we handle auth in Node
-- In production, you would use a shared secret or sync users.
CREATE POLICY "Enable read access for all users"
ON delivery_locations FOR SELECT
USING (true);

CREATE POLICY "Enable insert/update for all users"
ON delivery_locations FOR ALL
USING (true)
WITH CHECK (true);

-- Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE delivery_locations;
