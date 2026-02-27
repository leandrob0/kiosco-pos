use rusqlite::Connection;

use crate::error::{AppError, AppResult};
use crate::models::product::Product;

/// Adjust stock for a product by a delta (positive = add, negative = remove).
pub fn adjust_stock(conn: &Connection, product_id: &str, delta: i32) -> AppResult<Product> {
    // Verify product exists and check stock
    let current_qty: i32 = conn
        .query_row(
            "SELECT stock_qty FROM products WHERE id = ?1",
            [product_id],
            |row| row.get(0),
        )
        .map_err(|_| AppError::NotFound(format!("Product '{}' not found", product_id)))?;

    let new_qty = current_qty + delta;
    if new_qty < 0 {
        return Err(AppError::InvalidInput(format!(
            "Stock adjustment would result in negative stock (current: {}, delta: {})",
            current_qty, delta
        )));
    }

    conn.execute(
        "UPDATE products SET stock_qty = ?1, updated_at = datetime('now') WHERE id = ?2",
        rusqlite::params![new_qty, product_id],
    )?;

    crate::services::product_service::get_product_by_id(conn, product_id)
}

/// Get all products with stock at or below their minimum stock level.
pub fn get_low_stock_products(conn: &Connection) -> AppResult<Vec<Product>> {
    let mut stmt = conn.prepare(
        "SELECT id, barcode, name, description, category_id, supplier_id,
                cost_price, sell_price, iva_rate, stock_qty, min_stock,
                is_active, created_at, updated_at
         FROM products
         WHERE stock_qty <= min_stock AND min_stock > 0 AND is_active = 1
         ORDER BY (stock_qty - min_stock) ASC"
    )?;

    let products = stmt
        .query_map([], |row| {
            Ok(Product {
                id: row.get(0)?,
                barcode: row.get(1)?,
                name: row.get(2)?,
                description: row.get(3)?,
                category_id: row.get(4)?,
                supplier_id: row.get(5)?,
                cost_price: row.get(6)?,
                sell_price: row.get(7)?,
                iva_rate: row.get(8)?,
                stock_qty: row.get(9)?,
                min_stock: row.get(10)?,
                is_active: row.get(11)?,
                created_at: row.get(12)?,
                updated_at: row.get(13)?,
            })
        })?
        .filter_map(|r| r.ok())
        .collect();

    Ok(products)
}
