-- ==========================================
-- STABILIZATION: Add Delivery Coordinates
-- ==========================================
-- This migration adds delivery_latitude and delivery_longitude
-- to the orders table for stable, database-backed destination coordinates

-- Add columns
ALTER TABLE orders
ADD COLUMN IF NOT EXISTS delivery_latitude DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS delivery_longitude DOUBLE PRECISION;

-- Add index for performance
CREATE INDEX IF NOT EXISTS idx_orders_delivery_coords 
ON orders(delivery_latitude, delivery_longitude);

-- Add comments
COMMENT ON COLUMN orders.delivery_latitude IS 'Pre-geocoded delivery destination latitude - set at order creation';
COMMENT ON COLUMN orders.delivery_longitude IS 'Pre-geocoded delivery destination longitude - set at order creation';

-- Verify
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'orders'
AND column_name IN ('delivery_latitude', 'delivery_longitude');
