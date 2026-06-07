-- Fix for "null value in column weight" error
-- This makes the weight column optional, preventing crashes if the frontend sends null.

ALTER TABLE order_items
ALTER COLUMN weight DROP NOT NULL;

-- Optional: Set a default if needed, but NULL is safer for now to avoid false data.
-- ALTER TABLE order_items ALTER COLUMN weight SET DEFAULT 0;
