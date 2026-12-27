CREATE TABLE IF NOT EXISTS users (
  id {{PK}},
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  phone VARCHAR(20) NULL,
  password_hash VARCHAR(255) NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'customer',
  email_verified TINYINT NOT NULL DEFAULT 0,
  google_id VARCHAR(64) NULL,
  avatar_url VARCHAR(500) NULL,
  is_blocked TINYINT NOT NULL DEFAULT 0,
  admin_note TEXT NULL,
  created_at DATETIME NOT NULL,
  last_login_at DATETIME NULL
){{TAIL}};

CREATE TABLE IF NOT EXISTS auth_tokens (
  id {{PK}},
  user_id INT NOT NULL,
  type VARCHAR(20) NOT NULL,
  token_hash VARCHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
){{TAIL}};

CREATE TABLE IF NOT EXISTS addresses (
  id {{PK}},
  user_id INT NOT NULL,
  label VARCHAR(60) NOT NULL DEFAULT 'المنزل',
  neighborhood VARCHAR(120) NULL,
  street VARCHAR(200) NOT NULL,
  building VARCHAR(60) NOT NULL,
  floor VARCHAR(20) NULL,
  apartment VARCHAR(20) NULL,
  landmark VARCHAR(200) NULL,
  lat DECIMAL(10,7) NULL,
  lng DECIMAL(10,7) NULL,
  is_default TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
){{TAIL}};

CREATE TABLE IF NOT EXISTS categories (
  id {{PK}},
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description VARCHAR(300) NULL,
  image_url VARCHAR(500) NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT NOT NULL DEFAULT 1,
  discount_type VARCHAR(10) NULL,
  discount_value DECIMAL(10,2) NULL,
  discount_starts DATETIME NULL,
  discount_ends DATETIME NULL,
  discount_label VARCHAR(60) NULL
){{TAIL}};

CREATE TABLE IF NOT EXISTS menu_items (
  id {{PK}},
  category_id INT NOT NULL,
  name VARCHAR(160) NOT NULL,
  description VARCHAR(600) NULL,
  image_url VARCHAR(500) NULL,
  base_price DECIMAL(10,2) NULL,
  is_available TINYINT NOT NULL DEFAULT 1,
  is_featured TINYINT NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  prep_minutes INT NULL,
  discount_type VARCHAR(10) NULL,
  discount_value DECIMAL(10,2) NULL,
  discount_starts DATETIME NULL,
  discount_ends DATETIME NULL,
  discount_label VARCHAR(60) NULL,
  created_at DATETIME NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
){{TAIL}};

CREATE TABLE IF NOT EXISTS item_variants (
  id {{PK}},
  item_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_available TINYINT NOT NULL DEFAULT 1,
  FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE CASCADE
){{TAIL}};

CREATE TABLE IF NOT EXISTS item_extras (
  id {{PK}},
  item_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  is_available TINYINT NOT NULL DEFAULT 1,
  FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE CASCADE
){{TAIL}};

CREATE TABLE IF NOT EXISTS coupons (
  id {{PK}},
  code VARCHAR(40) NOT NULL UNIQUE,
  description VARCHAR(200) NULL,
  type VARCHAR(10) NOT NULL,
  value DECIMAL(10,2) NOT NULL,
  min_order DECIMAL(10,2) NOT NULL DEFAULT 0,
  max_discount DECIMAL(10,2) NULL,
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  max_uses INT NULL,
  used_count INT NOT NULL DEFAULT 0,
  is_active TINYINT NOT NULL DEFAULT 1
){{TAIL}};

CREATE TABLE IF NOT EXISTS banners (
  id {{PK}},
  title VARCHAR(160) NOT NULL,
  subtitle VARCHAR(300) NULL,
  image_url VARCHAR(500) NULL,
  link_url VARCHAR(300) NULL,
  button_text VARCHAR(60) NULL,
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active TINYINT NOT NULL DEFAULT 1
){{TAIL}};

CREATE TABLE IF NOT EXISTS orders (
  id {{PK}},
  code VARCHAR(20) NULL,
  user_id INT NOT NULL,
  customer_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(190) NULL,
  type VARCHAR(12) NOT NULL,
  payment_method VARCHAR(12) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'new',
  payment_status VARCHAR(12) NOT NULL DEFAULT 'unpaid',
  subtotal DECIMAL(10,2) NOT NULL,
  items_discount DECIMAL(10,2) NOT NULL DEFAULT 0,
  coupon_code VARCHAR(40) NULL,
  coupon_discount DECIMAL(10,2) NOT NULL DEFAULT 0,
  delivery_fee DECIMAL(10,2) NULL,
  adjustment DECIMAL(10,2) NOT NULL DEFAULT 0,
  adjustment_note VARCHAR(200) NULL,
  total DECIMAL(10,2) NOT NULL,
  address_json TEXT NULL,
  notes VARCHAR(500) NULL,
  admin_note VARCHAR(500) NULL,
  eta_minutes INT NULL,
  call_attempts INT NOT NULL DEFAULT 0,
  cancel_reason VARCHAR(200) NULL,
  review_requested TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  confirmed_at DATETIME NULL,
  completed_at DATETIME NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
){{TAIL}};

CREATE TABLE IF NOT EXISTS order_items (
  id {{PK}},
  order_id INT NOT NULL,
  item_id INT NULL,
  name VARCHAR(160) NOT NULL,
  variant_name VARCHAR(100) NULL,
  extras_json TEXT NULL,
  unit_original DECIMAL(10,2) NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  qty INT NOT NULL,
  note VARCHAR(200) NULL,
  line_total DECIMAL(10,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
){{TAIL}};

CREATE TABLE IF NOT EXISTS order_events (
  id {{PK}},
  order_id INT NOT NULL,
  status VARCHAR(24) NULL,
  payment_status VARCHAR(12) NULL,
  note VARCHAR(300) NULL,
  actor VARCHAR(120) NULL,
  created_at DATETIME NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
){{TAIL}};

CREATE TABLE IF NOT EXISTS reservations (
  id {{PK}},
  user_id INT NULL,
  type VARCHAR(12) NOT NULL,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  email VARCHAR(190) NULL,
  res_date VARCHAR(10) NOT NULL,
  res_time VARCHAR(5) NOT NULL,
  guests INT NOT NULL,
  occasion_name VARCHAR(120) NULL,
  notes VARCHAR(600) NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'new',
  admin_note VARCHAR(300) NULL,
  created_at DATETIME NOT NULL
){{TAIL}};

CREATE TABLE IF NOT EXISTS reviews (
  id {{PK}},
  user_id INT NULL,
  order_id INT NULL,
  author VARCHAR(120) NOT NULL,
  rating INT NOT NULL,
  body TEXT NULL,
  source VARCHAR(12) NOT NULL DEFAULT 'site',
  source_note VARCHAR(60) NULL,
  is_published TINYINT NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL
){{TAIL}};

CREATE TABLE IF NOT EXISTS contact_messages (
  id {{PK}},
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NULL,
  email VARCHAR(190) NULL,
  message TEXT NOT NULL,
  is_read TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL
){{TAIL}};

CREATE TABLE IF NOT EXISTS settings (
  skey VARCHAR(80) NOT NULL PRIMARY KEY,
  svalue TEXT NULL
){{TAIL}};

CREATE TABLE IF NOT EXISTS email_log (
  id {{PK}},
  to_email VARCHAR(190) NOT NULL,
  subject VARCHAR(300) NOT NULL,
  template VARCHAR(60) NULL,
  status VARCHAR(12) NOT NULL,
  error VARCHAR(500) NULL,
  created_at DATETIME NOT NULL
){{TAIL}};

CREATE TABLE IF NOT EXISTS audit_log (
  id {{PK}},
  user_id INT NULL,
  actor VARCHAR(120) NULL,
  action VARCHAR(60) NOT NULL,
  entity VARCHAR(40) NULL,
  entity_id INT NULL,
  details VARCHAR(500) NULL,
  created_at DATETIME NOT NULL
){{TAIL}};

CREATE INDEX idx_items_cat ON menu_items(category_id);
CREATE INDEX idx_variants_item ON item_variants(item_id);
CREATE INDEX idx_extras_item ON item_extras(item_id);
CREATE INDEX idx_orders_user ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created ON orders(created_at);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_events_order ON order_events(order_id);
CREATE INDEX idx_tokens_hash ON auth_tokens(token_hash);
CREATE INDEX idx_addr_user ON addresses(user_id);
CREATE INDEX idx_res_date ON reservations(res_date);
