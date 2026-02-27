use rusqlite::Connection;

use crate::error::AppResult;

/// Run all database migrations in order.
/// Uses a `_migrations` table to track which migrations have been applied.
pub fn run_migrations(conn: &Connection) -> AppResult<()> {
    // Create migrations tracking table
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS _migrations (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        );"
    )?;

    let migrations: Vec<(&str, &str)> = vec![
        ("001_initial_schema", MIGRATION_001),
        ("002_seed_categories", MIGRATION_002),
    ];

    for (name, sql) in migrations {
        let already_applied: bool = conn
            .query_row(
                "SELECT COUNT(*) > 0 FROM _migrations WHERE name = ?1",
                [name],
                |row| row.get(0),
            )?;

        if !already_applied {
            conn.execute_batch(sql)?;
            conn.execute(
                "INSERT INTO _migrations (name) VALUES (?1)",
                [name],
            )?;
        }
    }

    Ok(())
}

const MIGRATION_001: &str = r#"
-- Categories for organizing products
CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Suppliers / distributors
CREATE TABLE IF NOT EXISTS suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    contact_info TEXT,
    phone TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Products inventory
CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    barcode TEXT UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    category_id TEXT REFERENCES categories(id),
    supplier_id TEXT REFERENCES suppliers(id),
    cost_price TEXT NOT NULL DEFAULT '0',
    sell_price TEXT NOT NULL DEFAULT '0',
    iva_rate TEXT NOT NULL DEFAULT '21',
    stock_qty INTEGER NOT NULL DEFAULT 0,
    min_stock INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Index for fast barcode lookups (POS scanning)
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
-- Index for category filtering
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
-- Index for low-stock queries
CREATE INDEX IF NOT EXISTS idx_products_stock ON products(stock_qty, min_stock);

-- Customers with fiado (credit) accounts
CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    balance TEXT NOT NULL DEFAULT '0',
    credit_limit TEXT NOT NULL DEFAULT '0',
    notes TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Cash register sessions (apertura / cierre de caja)
CREATE TABLE IF NOT EXISTS cash_sessions (
    id TEXT PRIMARY KEY,
    opened_at TEXT NOT NULL DEFAULT (datetime('now')),
    closed_at TEXT,
    opening_cash TEXT NOT NULL DEFAULT '0',
    closing_cash TEXT,
    expected_cash TEXT,
    difference TEXT,
    notes TEXT
);

-- Sales transactions
CREATE TABLE IF NOT EXISTS sales (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES cash_sessions(id),
    customer_id TEXT REFERENCES customers(id),
    payment_method TEXT NOT NULL,
    subtotal TEXT NOT NULL DEFAULT '0',
    iva_total TEXT NOT NULL DEFAULT '0',
    total TEXT NOT NULL DEFAULT '0',
    is_fiado INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sales_session ON sales(session_id);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(created_at);

-- Individual items within a sale
CREATE TABLE IF NOT EXISTS sale_items (
    id TEXT PRIMARY KEY,
    sale_id TEXT NOT NULL REFERENCES sales(id),
    product_id TEXT NOT NULL REFERENCES products(id),
    product_name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price TEXT NOT NULL,
    iva_rate TEXT NOT NULL,
    subtotal TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON sale_items(sale_id);

-- Payments against customer fiado balances
CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL REFERENCES customers(id),
    amount TEXT NOT NULL,
    method TEXT NOT NULL,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);

-- Audit trail for bulk price updates (inflation management)
CREATE TABLE IF NOT EXISTS price_updates (
    id TEXT PRIMARY KEY,
    scope TEXT NOT NULL,
    scope_id TEXT,
    percentage TEXT NOT NULL,
    rounding_rule TEXT NOT NULL DEFAULT 'none',
    products_affected INTEGER NOT NULL DEFAULT 0,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);
"#;

const MIGRATION_002: &str = r#"
-- Seed typical Argentinian kiosco categories
INSERT OR IGNORE INTO categories (id, name, description) VALUES
    ('cat-bebidas', 'Bebidas', 'Gaseosas, aguas, jugos, cervezas, vinos'),
    ('cat-golosinas', 'Golosinas', 'Caramelos, chocolates, chicles, alfajores'),
    ('cat-galletitas', 'Galletitas', 'Galletas dulces y saladas, crackers'),
    ('cat-snacks', 'Snacks', 'Papas fritas, palitos, chizitos, maní'),
    ('cat-lacteos', 'Lácteos', 'Leche, yogur, manteca, quesos'),
    ('cat-fiambres', 'Fiambres', 'Jamón, queso en barra, salame, mortadela'),
    ('cat-panaderia', 'Panadería', 'Pan, facturas, medialunas, tortas'),
    ('cat-limpieza', 'Limpieza', 'Detergente, lavandina, desinfectante, esponjas'),
    ('cat-higiene', 'Higiene Personal', 'Jabón, shampoo, desodorante, papel higiénico'),
    ('cat-cigarrillos', 'Cigarrillos', 'Cigarrillos y tabaco'),
    ('cat-almacen', 'Almacén', 'Arroz, fideos, aceite, harina, azúcar, yerba, café'),
    ('cat-heladeria', 'Heladería', 'Helados, paletas, postres congelados'),
    ('cat-varios', 'Varios', 'Artículos varios, pilas, encendedores, bolsas');
"#;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_migrations_run_successfully() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("PRAGMA foreign_keys=ON;").unwrap();
        run_migrations(&conn).unwrap();

        // Verify tables exist
        let tables: Vec<String> = conn
            .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_%' ESCAPE '\\' ORDER BY name")
            .unwrap()
            .query_map([], |row| row.get(0))
            .unwrap()
            .filter_map(|r| r.ok())
            .collect();

        assert!(tables.contains(&"products".to_string()));
        assert!(tables.contains(&"categories".to_string()));
        assert!(tables.contains(&"customers".to_string()));
        assert!(tables.contains(&"sales".to_string()));
        assert!(tables.contains(&"sale_items".to_string()));
        assert!(tables.contains(&"cash_sessions".to_string()));
        assert!(tables.contains(&"payments".to_string()));
        assert!(tables.contains(&"price_updates".to_string()));
        assert!(tables.contains(&"suppliers".to_string()));
    }

    #[test]
    fn test_migrations_are_idempotent() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("PRAGMA foreign_keys=ON;").unwrap();
        run_migrations(&conn).unwrap();
        // Running again should not fail
        run_migrations(&conn).unwrap();
    }

    #[test]
    fn test_seed_categories_created() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("PRAGMA foreign_keys=ON;").unwrap();
        run_migrations(&conn).unwrap();

        let count: i32 = conn
            .query_row("SELECT COUNT(*) FROM categories", [], |row| row.get(0))
            .unwrap();

        assert_eq!(count, 13, "Should have 13 seed categories");
    }
}
