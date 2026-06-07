-- ============================================
-- PHASE 4: DYNAMIC SHOP LOCATION MANAGEMENT
-- ============================================
-- This migration creates a centralized shops table and links orders to shops
-- Backward compatible with Phase 3 (shop_latitude/longitude remain as fallback)

-- ============================================
-- 1. CREATE SHOPS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS shops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    address TEXT,
    phone TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT valid_latitude CHECK (latitude >= -90 AND latitude <= 90),
    CONSTRAINT valid_longitude CHECK (longitude >= -180 AND longitude <= 180),
    CONSTRAINT unique_shop_name UNIQUE (name)
);

-- Add index for active shops (frequently queried)
CREATE INDEX IF NOT EXISTS idx_shops_active ON shops(is_active);

-- Add comments for documentation
COMMENT ON TABLE shops IS 'Centralized shop/source locations for delivery orders';
COMMENT ON COLUMN shops.id IS 'Unique shop identifier';
COMMENT ON COLUMN shops.name IS 'Shop name (must be unique)';
COMMENT ON COLUMN shops.latitude IS 'Shop latitude coordinate';
COMMENT ON COLUMN shops.longitude IS 'Shop longitude coordinate';
COMMENT ON COLUMN shops.address IS 'Full shop address';
COMMENT ON COLUMN shops.is_active IS 'Whether shop is currently active for new orders';

-- ============================================
-- 2. INSERT DEFAULT SHOP (Marathahalli)
-- ============================================
INSERT INTO shops (name, latitude, longitude, address, is_active)
VALUES (
    'Marathahalli Main Shop',
    12.9569,
    77.7011,
    'Marathahalli, Bengaluru, Karnataka 560037',
    true
)
ON CONFLICT (name) DO NOTHING;

-- Store default shop ID for later use
DO $$
DECLARE
    default_shop_id UUID;
BEGIN
    SELECT id INTO default_shop_id FROM shops WHERE name = 'Marathahalli Main Shop';
    
    -- ============================================
    -- 3. UPDATE ORDERS TABLE - ADD SHOP_ID FK
    -- ============================================
    -- Add shop_id column if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'orders' AND column_name = 'shop_id'
    ) THEN
        ALTER TABLE orders ADD COLUMN shop_id UUID;
        
        -- Add foreign key constraint
        ALTER TABLE orders 
        ADD CONSTRAINT fk_orders_shop 
        FOREIGN KEY (shop_id) 
        REFERENCES shops(id) 
        ON DELETE SET NULL;
        
        -- Add index for performance
        CREATE INDEX idx_orders_shop_id ON orders(shop_id);
        
        -- Add comment
        COMMENT ON COLUMN orders.shop_id IS 'Reference to shop/source location for this order';
    END IF;
    
    -- ============================================
    -- 4. BACKFILL EXISTING ORDERS
    -- ============================================
    -- Set default shop for all orders without shop_id
    UPDATE orders
    SET shop_id = default_shop_id
    WHERE shop_id IS NULL;
    
    RAISE NOTICE 'Default shop ID: %', default_shop_id;
    RAISE NOTICE 'Phase 4 migration completed successfully';
END $$;

-- ============================================
-- 5. CREATE HELPER FUNCTION (OPTIONAL)
-- ============================================
-- Function to get shop coordinates by ID
CREATE OR REPLACE FUNCTION get_shop_coordinates(shop_uuid UUID)
RETURNS TABLE(latitude DOUBLE PRECISION, longitude DOUBLE PRECISION, name TEXT, address TEXT)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT s.latitude, s.longitude, s.name, s.address
    FROM shops s
    WHERE s.id = shop_uuid AND s.is_active = true;
END;
$$;

COMMENT ON FUNCTION get_shop_coordinates IS 'Helper function to fetch shop coordinates by ID';

-- ============================================
-- 6. ENABLE RLS ON SHOPS TABLE
-- ============================================
ALTER TABLE shops ENABLE ROW LEVEL SECURITY;

-- Policy: Everyone can read active shops
CREATE POLICY "Anyone can view active shops"
ON shops FOR SELECT
USING (is_active = true);

-- Policy: Only admins can insert/update/delete shops
CREATE POLICY "Admins can manage shops"
ON shops FOR ALL
USING (public.is_admin());

-- ============================================
-- 7. VERIFICATION QUERIES
-- ============================================
-- Run these to verify migration success:

-- Check shops table
-- SELECT * FROM shops;

-- Check orders with shop references
-- SELECT id, order_number, shop_id, shop_latitude, shop_longitude FROM orders LIMIT 5;

-- Verify RLS policies
-- SELECT * FROM pg_policies WHERE tablename = 'shops';

-- ============================================
-- ROLLBACK SCRIPT (IF NEEDED)
-- ============================================
-- CAUTION: Only use if you need to undo this migration

/*
-- Remove shop_id from orders
ALTER TABLE orders DROP CONSTRAINT IF EXISTS fk_orders_shop;
DROP INDEX IF EXISTS idx_orders_shop_id;
ALTER TABLE orders DROP COLUMN IF EXISTS shop_id;

-- Drop shops table
DROP FUNCTION IF EXISTS get_shop_coordinates;
DROP TABLE IF EXISTS shops CASCADE;
*/
