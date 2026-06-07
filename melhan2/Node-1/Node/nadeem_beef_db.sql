-- ============================================
-- NADEEM BEEF CENTRE DATABASE SCHEMA
-- ============================================

-- Create Database
CREATE DATABASE IF NOT EXISTS nadeem_beef_db;
USE nadeem_beef_db;

CREATE USER 'nadeem_user'@'localhost' IDENTIFIED BY 'secure_password';
GRANT ALL PRIVILEGES ON nadeem_beef_db.* TO 'nadeem_user'@'localhost';
FLUSH PRIVILEGES;
-- ============================================
-- USERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    role ENUM('customer', 'admin', 'delivery_boy') DEFAULT 'customer',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_role (role),
    INDEX idx_active (is_active)
);
select * from users;
-- ============================================
-- ADDRESSES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS addresses (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    full_address TEXT NOT NULL,
    landmark VARCHAR(200),
    city VARCHAR(100) DEFAULT 'Ambur',
    pincode VARCHAR(10) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user (user_id),
    INDEX idx_default (is_default),
    INDEX idx_user_default (user_id, is_default)
);
select * from addresses;
-- ============================================
-- PRODUCTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS products (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    price DECIMAL(10,2) NOT NULL,
    image_url VARCHAR(500),
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_category (category),
    INDEX idx_available (is_available),
    INDEX idx_price (price),
    FULLTEXT idx_search (name, description, category)
);
select * from products;
-- ============================================
-- PRODUCT VARIATIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS product_variations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    product_id INT NOT NULL,
    weight VARCHAR(50) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    stock_quantity INT DEFAULT 100,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    INDEX idx_product (product_id),
    INDEX idx_active (is_active),
    INDEX idx_stock (stock_quantity),
    UNIQUE KEY unique_variation (product_id, weight)
);

-- ============================================
-- CART TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS cart (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    variation_id INT NOT NULL,
    quantity INT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (variation_id) REFERENCES product_variations(id),
    UNIQUE KEY unique_cart_item (user_id, variation_id),
    INDEX idx_user_cart (user_id)
);

-- ============================================
-- ORDERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id INT NOT NULL,
    address_id INT NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    delivery_charge DECIMAL(10,2) DEFAULT 50,
    discount DECIMAL(10,2) DEFAULT 0,
    final_amount DECIMAL(10,2) NOT NULL,
    payment_method ENUM('cod', 'upi') DEFAULT 'cod',
    payment_status ENUM('pending', 'completed', 'failed') DEFAULT 'pending',
    order_status ENUM('placed', 'confirmed', 'preparing', 'packed', 'out_for_delivery', 'delivered', 'cancelled') DEFAULT 'placed',
    coupon_code VARCHAR(50),
    delivery_boy_id INT,
    razorpay_order_id VARCHAR(255),
    razorpay_payment_id VARCHAR(255),
    razorpay_signature VARCHAR(255),
    placed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    delivered_at TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (address_id) REFERENCES addresses(id),
    FOREIGN KEY (delivery_boy_id) REFERENCES users(id),
    INDEX idx_user_orders (user_id),
    INDEX idx_status (order_status),
    INDEX idx_payment_status (payment_status),
    INDEX idx_date (placed_at),
    INDEX idx_delivery_boy (delivery_boy_id)
);
select*from orders;
-- ============================================
-- ORDER ITEMS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS order_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_id INT NOT NULL,
    variation_id INT NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    weight VARCHAR(50) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    quantity INT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (variation_id) REFERENCES product_variations(id),
    INDEX idx_order (order_id),
    INDEX idx_variation (variation_id)
);

-- ============================================
-- COUPONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS coupons (
    id INT PRIMARY KEY AUTO_INCREMENT,
    code VARCHAR(50) UNIQUE NOT NULL,
    discount_type ENUM('percentage', 'fixed') DEFAULT 'percentage',
    discount_value DECIMAL(10,2) NOT NULL,
    min_order_amount DECIMAL(10,2) DEFAULT 0,
    max_discount DECIMAL(10,2),
    valid_from TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    valid_until TIMESTAMP NULL,
    usage_limit INT DEFAULT 100,
    times_used INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_active_code (code, is_active),
    INDEX idx_validity (valid_from, valid_until)
);

-- ============================================
-- NOTIFICATIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS notifications (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type ENUM('order', 'promotion', 'system', 'delivery') DEFAULT 'order',
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_notifications (user_id, is_read),
    INDEX idx_type (type),
    INDEX idx_created (created_at)
);

-- ============================================
-- REVIEWS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS reviews (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    order_id INT NOT NULL,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    is_approved BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (product_id) REFERENCES products(id),
    FOREIGN KEY (order_id) REFERENCES orders(id),
    UNIQUE KEY unique_review (user_id, product_id, order_id),
    INDEX idx_product_reviews (product_id, is_approved),
    INDEX idx_user_reviews (user_id)
);

-- ============================================
-- WISHLIST TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS wishlist (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id),
    UNIQUE KEY unique_wishlist (user_id, product_id),
    INDEX idx_user_wishlist (user_id)
);

-- ============================================
-- ORDER STATUS HISTORY TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS order_status_history (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_id INT NOT NULL,
    old_status ENUM('placed', 'confirmed', 'preparing', 'packed', 'out_for_delivery', 'delivered', 'cancelled'),
    new_status ENUM('placed', 'confirmed', 'preparing', 'packed', 'out_for_delivery', 'delivered', 'cancelled') NOT NULL,
    changed_by INT NOT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (changed_by) REFERENCES users(id),
    INDEX idx_order_history (order_id),
    INDEX idx_created_history (created_at)
);
select*from order_status_history;

CREATE TABLE IF NOT EXISTS contact_messages (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(200) NOT NULL,
  email VARCHAR(200) NOT NULL,
  phone VARCHAR(20),
  subject VARCHAR(255),
  message TEXT NOT NULL,
  status ENUM('new','read','archived') DEFAULT 'new',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE contact_messages ADD COLUMN handled_by INT NULL;
ALTER TABLE contact_messages ADD COLUMN admin_note TEXT NULL;
ALTER TABLE contact_messages ADD COLUMN responded_at TIMESTAMP NULL;
CREATE INDEX idx_contact_status ON contact_messages(status);
ALTER TABLE contact_messages ADD CONSTRAINT fk_contact_handled_by FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL;

select*from contact_messages;
-- ============================================
-- INSERT DEFAULT DATA
-- ============================================

-- Insert Admin User (password: Limra@beef)
INSERT INTO users (email, password, name, phone, role) VALUES
('nadeemqureishi345@gmail.com', '$2a$10$ZkqN9xG3kLQ8V3sFJwKQ4uWtXyZzAbCdEfGhIjKlMnOpQrStUvW1a', 'Nadeem Qureshi', '9876543210', 'admin');

-- Insert Delivery Boy (password: delivery@nadeem)
INSERT INTO users (email, password, name, phone, role) VALUES
('delivery@gmail.com', '$2a$10$XpQzLk9wRtYvFgHjKlMnOpQrStUvW1aZkqN9xG3kLQ8V3sFJwKQ4u', 'Rahul Kumar', '9876543211', 'delivery_boy');

-- Insert Sample Customer (password: customer@123)
INSERT INTO users (email, password, name, phone, role) VALUES
('customer1@gmail.com', '$2a$10$RtYvFgHjKlMnOpQrStUvW1aXpQzLk9wZkqN9xG3kLQ8V3sFJwKQ4u', 'Rajesh Kumar', '9876543212', 'customer');

-- Insert Products
INSERT INTO products (name, description, category, price, image_url) VALUES
('Premium Beef Steak', 'Tender, juicy premium steak cuts from grass-fed cattle. Perfect for grilling and pan-searing.', 'Premium Cuts', 850.00, ''),
('Beef Mince', 'Freshly minced beef with optimal fat content, ideal for kebabs, burgers, and curries.', 'Minced', 450.00, ''),
('Beef Ribs', 'Meaty beef ribs with bone, rich in flavor. Great for slow cooking and barbecues.', 'Bone-in', 600.00, ''),
('Beef Shanks', 'Perfect for slow-cooked curries, stews, and soups. Becomes tender and flavorful when cooked slowly.', 'Regular Cuts', 400.00, ''),
('Beef Liver', 'Fresh beef liver, rich in iron and nutrients. Excellent for traditional dishes and health benefits.', 'Offal', 350.00, ''),
('Beef Bones', 'High-quality bones for making rich soup stock, stews, and traditional bone broth.', 'Bone-in', 200.00, ''),
('Beef Chuck', 'Tender beef chuck cut, perfect for roasts, pot roasts, and slow-cooked dishes.', 'Regular Cuts', 550.00, ''),
('Beef Tenderloin', 'Premium tenderloin cut, the most tender part of beef. Ideal for special occasions.', 'Premium Cuts', 1200.00, ''),
('Beef Sausages', 'Fresh homemade beef sausages with traditional spices. Ready to cook.', 'Processed', 300.00, ''),
('Ground Beef', 'Fine ground beef with perfect lean-to-fat ratio for burgers, meatballs, and tacos.', 'Minced', 500.00, '');

-- Insert Product Variations
INSERT INTO product_variations (product_id, weight, price, stock_quantity) VALUES
-- Premium Beef Steak variations
(1, '250g', 212.50, 25),
(1, '500g', 425.00, 50),
(1, '1kg', 850.00, 100),
(1, '2kg', 1530.00, 30),

-- Beef Mince variations
(2, '250g', 112.50, 40),
(2, '500g', 225.00, 80),
(2, '1kg', 450.00, 150),

-- Beef Ribs variations
(3, '500g', 300.00, 40),
(3, '1kg', 600.00, 80),
(3, '2kg', 1080.00, 20),

-- Beef Shanks variations
(4, '1kg', 400.00, 60),
(4, '2kg', 760.00, 30),

-- Beef Liver variations
(5, '250g', 87.50, 40),
(5, '500g', 175.00, 80),
(5, '1kg', 350.00, 120),

-- Beef Bones variations
(6, '1kg', 200.00, 100),
(6, '2kg', 380.00, 50),
(6, '5kg', 900.00, 20),

-- Beef Chuck variations
(7, '500g', 275.00, 40),
(7, '1kg', 550.00, 80),

-- Beef Tenderloin variations
(8, '500g', 600.00, 15),
(8, '1kg', 1200.00, 30),

-- Beef Sausages variations
(9, '250g', 75.00, 60),
(9, '500g', 150.00, 120),
(9, '1kg', 300.00, 200),

-- Ground Beef variations
(10, '250g', 125.00, 50),
(10, '500g', 250.00, 100),
(10, '1kg', 500.00, 150);

-- Insert Sample Address for Customer
INSERT INTO addresses (user_id, full_address, landmark, pincode, is_default) VALUES
(3, '123 Main Street, Ambur', 'Near Mosque', '635802', TRUE),
(3, '456 Park Road, Ambur', 'Near Hospital', '635802', FALSE);

-- Insert Coupons
INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_discount, valid_from, valid_until, usage_limit) VALUES
('WELCOME10', 'percentage', 10.00, 500.00, 200.00, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 30 DAY), 1000),
('FIRST50', 'fixed', 50.00, 300.00, 50.00, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 60 DAY), 500),
('NADEEM25', 'percentage', 25.00, 1000.00, 500.00, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 90 DAY), 100),
('BEEFLOVER', 'percentage', 15.00, 750.00, 300.00, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 45 DAY), 200);

-- Insert Sample Notifications
INSERT INTO notifications (user_id, title, message, type) VALUES
(3, '🎉 Welcome to Nadeem Beef Centre!', 'Thank you for registering. Get 10% off on your first order with code WELCOME10', 'promotion'),
(3, '🚚 Free Delivery Available', 'Enjoy free delivery on orders above ₹500 in Ambur area', 'system'),
(1, '📊 Daily Sales Report', 'Today\'s sales: ₹18,500 from 24 orders', 'system');

-- Insert Sample Order for Customer
INSERT INTO orders (order_number, user_id, address_id, subtotal, delivery_charge, discount, final_amount, payment_method, payment_status, order_status, coupon_code, delivery_boy_id, placed_at) VALUES
('NB20241218123456', 3, 1, 1850.00, 0.00, 0.00, 1850.00, 'cod', 'completed', 'delivered', NULL, 2, DATE_SUB(NOW(), INTERVAL 2 DAY)),
('NB20241218123457', 3, 2, 1200.00, 50.00, 150.00, 1100.00, 'upi', 'completed', 'out_for_delivery', 'WELCOME10', 2, NOW());

-- Insert Order Items
INSERT INTO order_items (order_id, variation_id, product_name, weight, price, quantity) VALUES
(1, 3, 'Premium Beef Steak', '1kg', 850.00, 2),
(1, 8, 'Beef Mince', '500g', 225.00, 2),
(2, 11, 'Beef Ribs', '1kg', 600.00, 1),
(2, 17, 'Beef Liver', '500g', 175.00, 1),
(2, 19, 'Beef Bones', '1kg', 200.00, 1);

-- Insert Order Status History
INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, notes) VALUES
(1, NULL, 'placed', 3, 'Order placed by customer'),
(1, 'placed', 'confirmed', 1, 'Order confirmed by admin'),
(1, 'confirmed', 'preparing', 1, 'Order sent to kitchen'),
(1, 'preparing', 'packed', 1, 'Order packed and ready'),
(1, 'packed', 'out_for_delivery', 1, 'Assigned to delivery boy'),
(1, 'out_for_delivery', 'delivered', 2, 'Order delivered successfully'),
(2, NULL, 'placed', 3, 'Order placed by customer'),
(2, 'placed', 'confirmed', 1, 'Order confirmed by admin'),
(2, 'confirmed', 'preparing', 1, 'Order sent to kitchen'),
(2, 'preparing', 'packed', 1, 'Order packed and ready'),
(2, 'packed', 'out_for_delivery', 1, 'Assigned to delivery boy');

-- Insert Sample Review
INSERT INTO reviews (user_id, product_id, order_id, rating, comment, is_approved) VALUES
(3, 1, 1, 5, 'Excellent quality beef! Very fresh and tender. Will order again.', TRUE),
(3, 2, 1, 4, 'Good mince quality, perfect for kebabs.', TRUE);

-- Insert Sample Wishlist Item
INSERT INTO wishlist (user_id, product_id) VALUES
(3, 1),
(3, 3),
(3, 8);

-- ============================================
-- CREATE VIEWS FOR REPORTING
-- ============================================

-- View for Product Sales Report
CREATE VIEW product_sales_report AS
SELECT 
    p.id as product_id,
    p.name as product_name,
    p.category,
    COUNT(DISTINCT o.id) as total_orders,
    SUM(oi.quantity) as total_quantity_sold,
    SUM(oi.price * oi.quantity) as total_revenue,
    AVG(oi.price) as average_price
FROM products p
LEFT JOIN product_variations pv ON p.id = pv.product_id
LEFT JOIN order_items oi ON pv.id = oi.variation_id
LEFT JOIN orders o ON oi.order_id = o.id AND o.order_status = 'delivered'
GROUP BY p.id, p.name, p.category
ORDER BY total_revenue DESC;

-- View for Daily Sales Summary
CREATE VIEW daily_sales_summary AS
SELECT 
    DATE(placed_at) as sale_date,
    COUNT(*) as total_orders,
    SUM(final_amount) as total_revenue,
    AVG(final_amount) as average_order_value,
    SUM(CASE WHEN payment_method = 'cod' THEN 1 ELSE 0 END) as cod_orders,
    SUM(CASE WHEN payment_method = 'upi' THEN 1 ELSE 0 END) as upi_orders,
    SUM(delivery_charge) as total_delivery_charge,
    SUM(discount) as total_discount
FROM orders
WHERE order_status NOT IN ('cancelled')
GROUP BY DATE(placed_at)
ORDER BY sale_date DESC;

-- View for Customer Orders Summary
CREATE VIEW customer_orders_summary AS
SELECT 
    u.id as customer_id,
    u.name as customer_name,
    u.email,
    COUNT(DISTINCT o.id) as total_orders,
    SUM(o.final_amount) as total_spent,
    MAX(o.placed_at) as last_order_date,
    AVG(o.final_amount) as average_order_value,
    SUM(CASE WHEN o.order_status = 'delivered' THEN 1 ELSE 0 END) as delivered_orders
FROM users u
LEFT JOIN orders o ON u.id = o.user_id AND o.order_status NOT IN ('cancelled')
WHERE u.role = 'customer'
GROUP BY u.id, u.name, u.email;

-- ============================================
-- CREATE STORED PROCEDURES
-- ============================================

-- Procedure to Calculate Cart Total
DELIMITER //
CREATE PROCEDURE CalculateCartTotal(IN user_id_param INT)
BEGIN
    SELECT 
        SUM(c.quantity * pv.price) as subtotal,
        CASE 
            WHEN SUM(c.quantity * pv.price) > 500 THEN 0
            ELSE 50
        END as delivery_charge,
        SUM(c.quantity * pv.price) + 
        CASE 
            WHEN SUM(c.quantity * pv.price) > 500 THEN 0
            ELSE 50
        END as total_amount
    FROM cart c
    JOIN product_variations pv ON c.variation_id = pv.id
    WHERE c.user_id = user_id_param;
END //
DELIMITER ;

-- Procedure to Get Order Details
DELIMITER //
CREATE PROCEDURE GetOrderDetails(IN order_id_param INT)
BEGIN
    SELECT 
        o.*,
        u.name as customer_name,
        u.email as customer_email,
        u.phone as customer_phone,
        a.full_address,
        a.landmark,
        a.city,
        a.pincode,
        db.name as delivery_boy_name,
        db.phone as delivery_boy_phone,
        c.discount_value as coupon_discount_value,
        c.discount_type as coupon_discount_type
    FROM orders o
    JOIN users u ON o.user_id = u.id
    JOIN addresses a ON o.address_id = a.id
    LEFT JOIN users db ON o.delivery_boy_id = db.id
    LEFT JOIN coupons c ON o.coupon_code = c.code
    WHERE o.id = order_id_param;
END //
DELIMITER ;

-- ============================================
-- CREATE TRIGGERS
-- ============================================

-- Trigger to Update Product Stock on Order
DELIMITER //
CREATE TRIGGER UpdateStockOnOrder
AFTER INSERT ON order_items
FOR EACH ROW
BEGIN
    UPDATE product_variations 
    SET stock_quantity = stock_quantity - NEW.quantity
    WHERE id = NEW.variation_id;
END //
DELIMITER ;

-- Trigger to Log Order Status Changes
DELIMITER //
CREATE TRIGGER LogOrderStatusChange
AFTER UPDATE ON orders
FOR EACH ROW
BEGIN
    IF OLD.order_status != NEW.order_status THEN
        INSERT INTO order_status_history (order_id, old_status, new_status, changed_by, notes)
        VALUES (NEW.id, OLD.order_status, NEW.order_status, NEW.user_id, 'Status changed automatically');
    END IF;
END //
DELIMITER ;

-- Trigger to Update Coupon Usage
DELIMITER //
CREATE TRIGGER UpdateCouponUsage
AFTER UPDATE ON orders
FOR EACH ROW
BEGIN
    IF NEW.coupon_code IS NOT NULL AND OLD.coupon_code IS NULL THEN
        UPDATE coupons 
        SET times_used = times_used + 1
        WHERE code = NEW.coupon_code;
    END IF;
END //
DELIMITER ;

-- ============================================
-- GRANT PERMISSIONS (Optional - for production)
-- ============================================
-- CREATE USER 'nadeem_app'@'localhost' IDENTIFIED BY 'secure_password_here';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON nadeem_beef_db.* TO 'nadeem_app'@'localhost';
-- FLUSH PRIVILEGES;

-- ============================================
-- FINAL STATUS MESSAGE
-- ============================================
SELECT '✅ Database setup completed successfully!' as message;
SELECT COUNT(*) as total_users FROM users;
SELECT COUNT(*) as total_products FROM products;
SELECT COUNT(*) as total_variations FROM product_variations;
SELECT '🚀 Database is ready to use with Nadeem Beef Centre application!' as ready_message;