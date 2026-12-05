-- EventMaster Database Setup Script
-- Run this script in your PostgreSQL database

-- Create the database (run this as postgres user first)
-- CREATE DATABASE eventmasterdb;

-- Connect to the database
-- \c eventmasterdb;

-- Create users table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'user',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50);
ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT;

-- Insert default admin user (password: admin123)
-- Using a properly hashed bcrypt password
INSERT INTO users (name, email, password, role, created_at, updated_at) 
VALUES (
    'Admin User', 
    'admin@eventmaster.com', 
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewYmN7/A2HqC4ZX6', 
    'admin', 
    NOW(), 
    NOW()
) ON CONFLICT (email) DO NOTHING;

-- Create services table
CREATE TABLE IF NOT EXISTS services (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price_from INTEGER NOT NULL,
    category VARCHAR(100),
    features JSONB,
    image_url VARCHAR(500),
    popular BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create equipment table
CREATE TABLE IF NOT EXISTS equipment (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price_per_day INTEGER NOT NULL,
    category VARCHAR(100),
    image_url VARCHAR(500),
    available BOOLEAN DEFAULT true,
    stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    maintenance_status VARCHAR(30) NOT NULL DEFAULT 'available',
    maintenance_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create bookings table
CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    service_name VARCHAR(255),
    event_date DATE,
    status VARCHAR(50) DEFAULT 'pending',
    total_amount INTEGER,
    event_type VARCHAR(100),
    guests INTEGER,
    message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE bookings ADD COLUMN IF NOT EXISTS deleted BOOLEAN DEFAULT FALSE;

ALTER TABLE equipment ADD COLUMN IF NOT EXISTS stock_quantity INTEGER NOT NULL DEFAULT 0;
ALTER TABLE equipment ADD COLUMN IF NOT EXISTS maintenance_status VARCHAR(30) NOT NULL DEFAULT 'available';
ALTER TABLE equipment ADD COLUMN IF NOT EXISTS maintenance_notes TEXT;
UPDATE equipment SET stock_quantity = 10 WHERE stock_quantity = 0;

-- Equipment rental workflow used by the web and mobile clients
CREATE TABLE IF NOT EXISTS equipment_rentals (
    id SERIAL PRIMARY KEY,
    customer_name VARCHAR(255) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(50),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days INTEGER NOT NULL CHECK (total_days > 0),
    total_cost INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(50) DEFAULT 'pending',
    special_requests TEXT,
    deleted BOOLEAN DEFAULT FALSE,
    inventory_deducted BOOLEAN DEFAULT FALSE,
    returned_at TIMESTAMPTZ,
    return_condition VARCHAR(30),
    damage_fee INTEGER NOT NULL DEFAULT 0,
    late_fee INTEGER NOT NULL DEFAULT 0,
    security_deposit INTEGER NOT NULL DEFAULT 0,
    deposit_paid INTEGER NOT NULL DEFAULT 0,
    amount_paid INTEGER NOT NULL DEFAULT 0,
    payment_status VARCHAR(30) NOT NULL DEFAULT 'pending',
    refund_amount INTEGER NOT NULL DEFAULT 0,
    subtotal INTEGER NOT NULL DEFAULT 0,
    discount_code VARCHAR(50),
    discount_amount INTEGER NOT NULL DEFAULT 0,
    tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
    tax_amount INTEGER NOT NULL DEFAULT 0,
    invoice_number VARCHAR(40) UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS inventory_deducted BOOLEAN DEFAULT FALSE;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS returned_at TIMESTAMPTZ;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS return_condition VARCHAR(30);
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS damage_fee INTEGER NOT NULL DEFAULT 0;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS late_fee INTEGER NOT NULL DEFAULT 0;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS security_deposit INTEGER NOT NULL DEFAULT 0;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS deposit_paid INTEGER NOT NULL DEFAULT 0;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS amount_paid INTEGER NOT NULL DEFAULT 0;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS payment_status VARCHAR(30) NOT NULL DEFAULT 'pending';
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS refund_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS subtotal INTEGER NOT NULL DEFAULT 0;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS discount_code VARCHAR(50);
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS discount_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS tax_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE equipment_rentals ADD COLUMN IF NOT EXISTS invoice_number VARCHAR(40);
CREATE UNIQUE INDEX IF NOT EXISTS idx_equipment_rentals_invoice_number ON equipment_rentals(invoice_number) WHERE invoice_number IS NOT NULL;

CREATE TABLE IF NOT EXISTS equipment_rental_items (
    id SERIAL PRIMARY KEY,
    rental_id INTEGER NOT NULL REFERENCES equipment_rentals(id) ON DELETE CASCADE,
    equipment_id INTEGER NOT NULL REFERENCES equipment(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price INTEGER NOT NULL,
    total_price INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_equipment_rentals_dates ON equipment_rentals(start_date, end_date, status);
CREATE INDEX IF NOT EXISTS idx_equipment_rental_items_equipment ON equipment_rental_items(equipment_id);

CREATE TABLE IF NOT EXISTS rental_payments (
    id SERIAL PRIMARY KEY,
    rental_id INTEGER NOT NULL REFERENCES equipment_rentals(id) ON DELETE CASCADE,
    payment_kind VARCHAR(20) NOT NULL CHECK (payment_kind IN ('rent', 'deposit', 'refund')),
    amount INTEGER NOT NULL CHECK (amount > 0),
    provider VARCHAR(50) DEFAULT 'manual',
    transaction_reference VARCHAR(255),
    notes TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'completed',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rental_payments_rental ON rental_payments(rental_id, created_at);

CREATE SEQUENCE IF NOT EXISTS rental_invoice_number_seq START 1001;

CREATE TABLE IF NOT EXISTS rental_coupons (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
    discount_value INTEGER NOT NULL CHECK (discount_value >= 0),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    valid_from DATE,
    valid_until DATE,
    usage_limit INTEGER,
    used_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rental_notifications (
    id SERIAL PRIMARY KEY,
    rental_id INTEGER REFERENCES equipment_rentals(id) ON DELETE CASCADE,
    channel VARCHAR(20) NOT NULL DEFAULT 'whatsapp',
    event_type VARCHAR(30) NOT NULL,
    recipient VARCHAR(100),
    message TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'queued',
    provider_message_id VARCHAR(255),
    external_message_id VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_rental_notifications_rental ON rental_notifications(rental_id, created_at);
ALTER TABLE rental_notifications ADD COLUMN IF NOT EXISTS external_message_id VARCHAR(255);
CREATE UNIQUE INDEX IF NOT EXISTS idx_rental_notifications_external_message ON rental_notifications(external_message_id) WHERE external_message_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS rental_return_photos (
    id SERIAL PRIMARY KEY,
    rental_id INTEGER NOT NULL REFERENCES equipment_rentals(id) ON DELETE CASCADE,
    file_name VARCHAR(255),
    mime_type VARCHAR(100),
    photo_data TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS permissions JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_code VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS loyalty_points INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code) WHERE referral_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    actor_user_id INTEGER REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100),
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS suppliers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS equipment_purchases (
    id SERIAL PRIMARY KEY,
    supplier_id INTEGER REFERENCES suppliers(id),
    equipment_id INTEGER NOT NULL REFERENCES equipment(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_cost INTEGER NOT NULL DEFAULT 0,
    purchased_at DATE NOT NULL DEFAULT CURRENT_DATE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_templates (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    event_type VARCHAR(100),
    guest_count INTEGER,
    service_name VARCHAR(255),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_favorites (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_type VARCHAR(30) NOT NULL CHECK (item_type IN ('service', 'equipment')),
    item_id INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, item_type, item_id)
);

CREATE TABLE IF NOT EXISTS user_devices (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    push_token TEXT NOT NULL,
    platform VARCHAR(20),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, push_token)
);

CREATE TABLE IF NOT EXISTS user_notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user ON user_notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS rental_return_photos (
    id SERIAL PRIMARY KEY,
    rental_id INTEGER NOT NULL REFERENCES equipment_rentals(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    photo_data TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rental_return_photos_rental ON rental_return_photos(rental_id, created_at);

CREATE TABLE IF NOT EXISTS rental_signatures (
    id SERIAL PRIMARY KEY,
    rental_id INTEGER NOT NULL REFERENCES equipment_rentals(id) ON DELETE CASCADE,
    signer_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    signer_name VARCHAR(255) NOT NULL,
    signer_email VARCHAR(255),
    signature_data TEXT NOT NULL,
    agreement_text TEXT NOT NULL,
    ip_address VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rental_signatures_rental ON rental_signatures(rental_id, created_at DESC);

CREATE TABLE IF NOT EXISTS rental_delivery_locations (
    id SERIAL PRIMARY KEY,
    rental_id INTEGER NOT NULL REFERENCES equipment_rentals(id) ON DELETE CASCADE,
    recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    accuracy NUMERIC(10, 2),
    status VARCHAR(30) NOT NULL DEFAULT 'in_transit',
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rental_delivery_locations_rental ON rental_delivery_locations(rental_id, created_at DESC);

CREATE TABLE IF NOT EXISTS venues (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    address TEXT,
    capacity INTEGER,
    price_from INTEGER DEFAULT 0,
    amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vendors (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    phone VARCHAR(50),
    email VARCHAR(255),
    notes TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_packages (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    package_type VARCHAR(30) NOT NULL CHECK (package_type IN ('catering', 'decoration')),
    description TEXT,
    price_from INTEGER NOT NULL DEFAULT 0,
    features JSONB NOT NULL DEFAULT '[]'::jsonb,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_guests (
    id SERIAL PRIMARY KEY,
    booking_id INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    email VARCHAR(255),
    rsvp_status VARCHAR(30) NOT NULL DEFAULT 'pending',
    table_number VARCHAR(30),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_checklist_items (
    id SERIAL PRIMARY KEY,
    booking_id INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    due_date DATE,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    assigned_to INTEGER REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_timeline_items (
    id SERIAL PRIMARY KEY,
    booking_id INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    starts_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS quotations (
    id SERIAL PRIMARY KEY,
    booking_id INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
    customer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    quote_number VARCHAR(40) UNIQUE,
    subtotal INTEGER NOT NULL DEFAULT 0,
    discount_amount INTEGER NOT NULL DEFAULT 0,
    tax_amount INTEGER NOT NULL DEFAULT 0,
    total_amount INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'draft',
    valid_until DATE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS quotation_number_seq START 1;

CREATE TABLE IF NOT EXISTS quotation_items (
    id SERIAL PRIMARY KEY,
    quotation_id INTEGER NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
    description VARCHAR(500) NOT NULL,
    quantity NUMERIC(10, 2) NOT NULL DEFAULT 1,
    unit_price INTEGER NOT NULL DEFAULT 0,
    line_total INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_quotation_items_quote ON quotation_items(quotation_id);

CREATE TABLE IF NOT EXISTS event_vendor_assignments (
    id SERIAL PRIMARY KEY,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    vendor_id INTEGER NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
    assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    role VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'completed', 'cancelled')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(booking_id, vendor_id)
);

CREATE TABLE IF NOT EXISTS event_staff_assignments (
    id SERIAL PRIMARY KEY,
    booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    role VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'completed', 'cancelled')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(booking_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_event_vendor_assignments_booking ON event_vendor_assignments(booking_id);
CREATE INDEX IF NOT EXISTS idx_event_staff_assignments_booking ON event_staff_assignments(booking_id);

-- Create indexes for bookings
CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_event_date ON bookings(event_date);

-- Create reviews table
CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    booking_id INTEGER REFERENCES bookings(id),
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    approved BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert sample services
INSERT INTO services (name, description, price_from, category, features, popular) VALUES
('Luxury Wedding Package', 'Complete luxury wedding planning with premium decorations and world-class entertainment', 500000, 'wedding', '["Premium venue decoration", "5-star catering", "Professional photography", "Live entertainment"]', true),
('Corporate Events', 'Professional corporate event management with cutting-edge technology', 150000, 'corporate', '["Modern AV setup", "Registration systems", "Professional catering", "Live streaming"]', false),
('Birthday Celebrations', 'Magical birthday celebrations with custom themes and entertainment', 25000, 'birthday', '["Custom themes", "Entertainment", "Interactive games", "Photo booths"]', false),
('Anniversary Celebrations', 'Romantic anniversary setups with elegant decorations and intimate ambiance', 35000, 'anniversary', '["Romantic lighting", "Floral arrangements", "Live music", "Private dining"]', false),
('Cultural Events', 'Traditional cultural celebrations with authentic decorations and performances', 75000, 'cultural', '["Traditional decor", "Cultural performances", "Authentic cuisine", "Religious ceremonies"]', false),
('Product Launches', 'Professional product launch events with modern staging and media coverage', 100000, 'corporate', '["Modern staging", "Media management", "Interactive displays", "Networking spaces"]', false)
ON CONFLICT DO NOTHING;

-- Insert sample equipment
INSERT INTO equipment (name, description, price_per_day, category, available) VALUES
('Premium Chiavari Chairs', 'Elegant premium chairs perfect for luxury events', 200, 'furniture', true),
('Professional Sound System', 'High-end audio equipment for crystal-clear sound', 8000, 'audio', true),
('LED Stage Lighting', 'Professional RGB LED lighting with DMX control', 12000, 'lighting', true),
('Silent Generator', 'Ultra-quiet power generator for premium events', 6000, 'power', true),
('Round Tables', 'Elegant round tables for dining and gatherings', 300, 'furniture', true),
('Wedding Mandap', 'Beautiful traditional mandap for Hindu weddings', 25000, 'decor', true),
('Catering Equipment', 'Complete catering setup with utensils and serving items', 5000, 'catering', true),
('Photo Booth Setup', 'Interactive photo booth with props and backdrop', 3500, 'entertainment', true)
ON CONFLICT DO NOTHING;

-- Verify setup
SELECT 'Database setup completed successfully!' as message;

-- Show table counts
SELECT 
    'users' as table_name, COUNT(*) as count FROM users
UNION ALL
SELECT 
    'services' as table_name, COUNT(*) as count FROM services
UNION ALL
SELECT 
    'equipment' as table_name, COUNT(*) as count FROM equipment
UNION ALL
SELECT 
    'bookings' as table_name, COUNT(*) as count FROM bookings;

-- Show admin user
SELECT name, email, role FROM users WHERE role = 'admin';
