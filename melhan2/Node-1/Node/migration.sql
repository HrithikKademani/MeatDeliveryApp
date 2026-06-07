-- Run this script in your Supabase Dashboard -> SQL Editor

-- 1. Add new columns for precise address tracking (State, Latitude, Longitude)
ALTER TABLE addresses 
ADD COLUMN IF NOT EXISTS state TEXT,
ADD COLUMN IF NOT EXISTS lat FLOAT8,
ADD COLUMN IF NOT EXISTS lng FLOAT8;

-- 2. Remove the hardcoded default city 'Ambur'
-- This ensures that we rely on the actual city provided by the user/pincode lookup
ALTER TABLE addresses
ALTER COLUMN city DROP DEFAULT;
