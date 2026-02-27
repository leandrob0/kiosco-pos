use rusqlite::Connection;
use rust_decimal::Decimal;

use std::str::FromStr;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::sale::{DailySummary, NewSale, Sale, SaleItem};
use crate::services::product_service;

/// Create a new sale. This is an atomic operation that:
/// 1. Validates that a cash session is open
/// 2. Validates stock availability for all items
/// 3. Deducts stock from products
/// 4. Calculates IVA for each item
/// 5. Creates the sale and sale_items records
/// 6. If payment is "fiado", updates the customer's balance
pub fn create_sale(conn: &Connection, input: NewSale) -> AppResult<Sale> {
    // 1. Verify a cash session is open
    let session_id: String = conn
        .query_row(
            "SELECT id FROM cash_sessions WHERE closed_at IS NULL ORDER BY opened_at DESC LIMIT 1",
            [],
            |row| row.get(0),
        )
        .map_err(|_| AppError::CajaNotOpen)?;

    let is_fiado = input.payment_method == "fiado";

    // If fiado, customer_id is required
    if is_fiado && input.customer_id.is_none() {
        return Err(AppError::InvalidInput(
            "A customer must be selected for fiado sales".to_string(),
        ));
    }

    if input.items.is_empty() {
        return Err(AppError::InvalidInput("Sale must have at least one item".to_string()));
    }

    // Begin transaction
    conn.execute_batch("BEGIN TRANSACTION")?;

    let sale_id = Uuid::new_v4().to_string();
    let mut subtotal_acc = Decimal::ZERO;
    let mut iva_acc = Decimal::ZERO;

    // 2-3. Validate stock and build sale items
    for item in &input.items {
        let product = match product_service::get_product_by_id(conn, &item.product_id) {
            Ok(p) => p,
            Err(e) => {
                conn.execute_batch("ROLLBACK")?;
                return Err(e);
            }
        };

        if product.stock_qty < item.quantity {
            conn.execute_batch("ROLLBACK")?;
            return Err(AppError::InsufficientStock {
                product_name: product.name.clone(),
                requested: item.quantity,
                available: product.stock_qty,
            });
        }

        let unit_price = Decimal::from_str(&product.sell_price)
            .map_err(|_| AppError::Internal("Invalid sell_price format".to_string()))?;
        let iva_rate = Decimal::from_str(&product.iva_rate)
            .map_err(|_| AppError::Internal("Invalid iva_rate format".to_string()))?;
        let qty = Decimal::from(item.quantity);

        let item_subtotal = unit_price * qty;
        let item_iva = item_subtotal * iva_rate / Decimal::from(100);

        subtotal_acc += item_subtotal;
        iva_acc += item_iva;

        // Insert sale item
        let item_id = Uuid::new_v4().to_string();
        if let Err(e) = conn.execute(
            "INSERT INTO sale_items (id, sale_id, product_id, product_name, quantity, unit_price, iva_rate, subtotal)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            rusqlite::params![
                item_id,
                sale_id,
                item.product_id,
                product.name,
                item.quantity,
                product.sell_price,
                product.iva_rate,
                item_subtotal.to_string(),
            ],
        ) {
            conn.execute_batch("ROLLBACK")?;
            return Err(AppError::DatabaseError(e.to_string()));
        }

        // Deduct stock
        if let Err(e) = conn.execute(
            "UPDATE products SET stock_qty = stock_qty - ?1, updated_at = datetime('now') WHERE id = ?2",
            rusqlite::params![item.quantity, item.product_id],
        ) {
            conn.execute_batch("ROLLBACK")?;
            return Err(AppError::DatabaseError(e.to_string()));
        }
    }

    let total = subtotal_acc + iva_acc;

    // 5. Insert sale record
    if let Err(e) = conn.execute(
        "INSERT INTO sales (id, session_id, customer_id, payment_method, subtotal, iva_total, total, is_fiado)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        rusqlite::params![
            sale_id,
            session_id,
            input.customer_id,
            input.payment_method,
            subtotal_acc.to_string(),
            iva_acc.to_string(),
            total.to_string(),
            is_fiado as i32,
        ],
    ) {
        conn.execute_batch("ROLLBACK")?;
        return Err(AppError::DatabaseError(e.to_string()));
    }

    // 6. If fiado, update customer balance
    if is_fiado {
        if let Some(ref customer_id) = input.customer_id {
            if let Err(e) = conn.execute(
                "UPDATE customers SET balance = CAST(
                    (CAST(balance AS REAL) + ?1) AS TEXT
                 ) WHERE id = ?2",
                rusqlite::params![total.to_string(), customer_id],
            ) {
                conn.execute_batch("ROLLBACK")?;
                return Err(AppError::DatabaseError(e.to_string()));
            }
        }
    }

    conn.execute_batch("COMMIT")?;

    get_sale_by_id(conn, &sale_id)
}

pub fn get_sale_by_id(conn: &Connection, id: &str) -> AppResult<Sale> {
    conn.query_row(
        "SELECT id, session_id, customer_id, payment_method, subtotal, iva_total, total, is_fiado, created_at
         FROM sales WHERE id = ?1",
        [id],
        |row| {
            Ok(Sale {
                id: row.get(0)?,
                session_id: row.get(1)?,
                customer_id: row.get(2)?,
                payment_method: row.get(3)?,
                subtotal: row.get(4)?,
                iva_total: row.get(5)?,
                total: row.get(6)?,
                is_fiado: row.get(7)?,
                created_at: row.get(8)?,
            })
        },
    )
    .map_err(|_| AppError::NotFound(format!("Sale '{}' not found", id)))
}

pub fn get_sale_items(conn: &Connection, sale_id: &str) -> AppResult<Vec<SaleItem>> {
    let mut stmt = conn.prepare(
        "SELECT id, sale_id, product_id, product_name, quantity, unit_price, iva_rate, subtotal
         FROM sale_items WHERE sale_id = ?1"
    )?;

    let items = stmt
        .query_map([sale_id], |row| {
            Ok(SaleItem {
                id: row.get(0)?,
                sale_id: row.get(1)?,
                product_id: row.get(2)?,
                product_name: row.get(3)?,
                quantity: row.get(4)?,
                unit_price: row.get(5)?,
                iva_rate: row.get(6)?,
                subtotal: row.get(7)?,
            })
        })?
        .filter_map(|r| r.ok())
        .collect();

    Ok(items)
}

pub fn get_daily_sales(conn: &Connection, date: &str) -> AppResult<Vec<Sale>> {
    let mut stmt = conn.prepare(
        "SELECT id, session_id, customer_id, payment_method, subtotal, iva_total, total, is_fiado, created_at
         FROM sales WHERE date(created_at) = ?1 ORDER BY created_at DESC"
    )?;

    let sales = stmt
        .query_map([date], |row| {
            Ok(Sale {
                id: row.get(0)?,
                session_id: row.get(1)?,
                customer_id: row.get(2)?,
                payment_method: row.get(3)?,
                subtotal: row.get(4)?,
                iva_total: row.get(5)?,
                total: row.get(6)?,
                is_fiado: row.get(7)?,
                created_at: row.get(8)?,
            })
        })?
        .filter_map(|r| r.ok())
        .collect();

    Ok(sales)
}

pub fn get_daily_summary(conn: &Connection, date: &str) -> AppResult<DailySummary> {
    let total_sales: i32 = conn
        .query_row(
            "SELECT COUNT(*) FROM sales WHERE date(created_at) = ?1",
            [date],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let total_revenue: String = conn
        .query_row(
            "SELECT COALESCE(SUM(CAST(total AS REAL)), 0) FROM sales WHERE date(created_at) = ?1",
            [date],
            |row| row.get::<_, f64>(0),
        )
        .map(|v| format!("{:.2}", v))
        .unwrap_or_else(|_| "0.00".to_string());

    let total_iva: String = conn
        .query_row(
            "SELECT COALESCE(SUM(CAST(iva_total AS REAL)), 0) FROM sales WHERE date(created_at) = ?1",
            [date],
            |row| row.get::<_, f64>(0),
        )
        .map(|v| format!("{:.2}", v))
        .unwrap_or_else(|_| "0.00".to_string());

    let cash_total: String = conn
        .query_row(
            "SELECT COALESCE(SUM(CAST(total AS REAL)), 0) FROM sales WHERE date(created_at) = ?1 AND payment_method = 'cash'",
            [date],
            |row| row.get::<_, f64>(0),
        )
        .map(|v| format!("{:.2}", v))
        .unwrap_or_else(|_| "0.00".to_string());

    let digital_total: String = conn
        .query_row(
            "SELECT COALESCE(SUM(CAST(total AS REAL)), 0) FROM sales WHERE date(created_at) = ?1 AND payment_method IN ('mercadopago', 'transfer', 'card')",
            [date],
            |row| row.get::<_, f64>(0),
        )
        .map(|v| format!("{:.2}", v))
        .unwrap_or_else(|_| "0.00".to_string());

    let fiado_total: String = conn
        .query_row(
            "SELECT COALESCE(SUM(CAST(total AS REAL)), 0) FROM sales WHERE date(created_at) = ?1 AND is_fiado = 1",
            [date],
            |row| row.get::<_, f64>(0),
        )
        .map(|v| format!("{:.2}", v))
        .unwrap_or_else(|_| "0.00".to_string());

    Ok(DailySummary {
        date: date.to_string(),
        total_sales,
        total_revenue,
        total_iva,
        cash_total,
        digital_total,
        fiado_total,
    })
}
