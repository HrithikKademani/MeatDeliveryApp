-- Phase 3A: Add shop coordinates to orders table
-- This allows admin to configure shop location instead of hardcoding

ALTER TABLE orders
ADD COLUMN IF NOT EXISTS shop_latitude DOUBLE PRECISION DEFAULT 12.9569,
ADD COLUMN IF NOT EXISTS shop_longitude DOUBLE PRECISION DEFAULT 77.7011;

-- Update existing orders with default shop location (Marathahalli)
UPDATE orders
SET shop_latitude = 12.9569,
    shop_longitude = 77.7011
WHERE shop_latitude IS NULL OR shop_longitude IS NULL;

-- Add comments for documentation
COMMENT ON COLUMN orders.shop_latitude IS 'Latitude of shop/source location for delivery route';
COMMENT ON COLUMN orders.shop_longitude IS 'Longitude of shop/source location for delivery route';
