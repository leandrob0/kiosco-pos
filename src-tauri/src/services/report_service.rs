use rusqlite::Connection;
use serde::Serialize;

use crate::error::AppResult;

#[derive(Debug, Serialize)]
pub struct TopProduct {
    pub product_name: String,
    pub total_quantity: i32,
    pub total_revenue: String,
}

#[derive(Debug, Serialize)]
pub struct CategorySales {
    pub category_name: String,
    pub total_sales: i32,
    pub total_revenue: String,
}

/// Get top-selling products within a date range.
pub fn top_products(
    conn: &Connection,
    date_from: &str,
    date_to: &str,
    limit: i32,
) -> AppResult<Vec<TopProduct>> {
    let mut stmt = conn.prepare(
        "SELECT si.product_name,
                SUM(si.quantity) as total_qty,
                SUM(CAST(si.subtotal AS REAL)) as total_rev
         FROM sale_items si
         JOIN sales s ON s.id = si.sale_id
         WHERE date(s.created_at) BETWEEN ?1 AND ?2
         GROUP BY si.product_name
         ORDER BY total_qty DESC
         LIMIT ?3"
    )?;

    let products = stmt
        .query_map(rusqlite::params![date_from, date_to, limit], |row| {
            Ok(TopProduct {
                product_name: row.get(0)?,
                total_quantity: row.get(1)?,
                total_revenue: format!("{:.2}", row.get::<_, f64>(2)?),
            })
        })?
        .filter_map(|r| r.ok())
        .collect();

    Ok(products)
}

/// Get sales breakdown by category within a date range.
pub fn sales_by_category(
    conn: &Connection,
    date_from: &str,
    date_to: &str,
) -> AppResult<Vec<CategorySales>> {
    let mut stmt = conn.prepare(
        "SELECT COALESCE(c.name, 'Sin Categoría') as cat_name,
                COUNT(DISTINCT s.id) as total_sales,
                SUM(CAST(si.subtotal AS REAL)) as total_rev
         FROM sale_items si
         JOIN sales s ON s.id = si.sale_id
         JOIN products p ON p.id = si.product_id
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE date(s.created_at) BETWEEN ?1 AND ?2
         GROUP BY c.name
         ORDER BY total_rev DESC"
    )?;

    let categories = stmt
        .query_map(rusqlite::params![date_from, date_to], |row| {
            Ok(CategorySales {
                category_name: row.get(0)?,
                total_sales: row.get(1)?,
                total_revenue: format!("{:.2}", row.get::<_, f64>(2)?),
            })
        })?
        .filter_map(|r| r.ok())
        .collect();

    Ok(categories)
}
