use rusqlite::Connection;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::product::{NewProduct, Product, ProductFilter, UpdateProduct};

pub fn list_products(conn: &Connection, filter: ProductFilter) -> AppResult<Vec<Product>> {
    let mut sql = String::from(
        "SELECT id, barcode, name, description, category_id, supplier_id,
                cost_price, sell_price, iva_rate, stock_qty, min_stock,
                is_active, created_at, updated_at
         FROM products WHERE 1=1"
    );
    let mut params: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();

    if let Some(ref search) = filter.search {
        sql.push_str(" AND (name LIKE ?1 OR barcode LIKE ?1)");
        params.push(Box::new(format!("%{}%", search)));
    }

    if let Some(ref cat_id) = filter.category_id {
        let idx = params.len() + 1;
        sql.push_str(&format!(" AND category_id = ?{}", idx));
        params.push(Box::new(cat_id.clone()));
    }

    if let Some(ref sup_id) = filter.supplier_id {
        let idx = params.len() + 1;
        sql.push_str(&format!(" AND supplier_id = ?{}", idx));
        params.push(Box::new(sup_id.clone()));
    }

    if filter.low_stock_only.unwrap_or(false) {
        sql.push_str(" AND stock_qty <= min_stock AND min_stock > 0");
    }

    if filter.active_only.unwrap_or(true) {
        sql.push_str(" AND is_active = 1");
    }

    sql.push_str(" ORDER BY name");

    let mut stmt = conn.prepare(&sql)?;
    let param_refs: Vec<&dyn rusqlite::types::ToSql> = params.iter().map(|p| p.as_ref()).collect();

    let products = stmt
        .query_map(param_refs.as_slice(), |row| {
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

pub fn get_product_by_barcode(conn: &Connection, barcode: &str) -> AppResult<Product> {
    conn.query_row(
        "SELECT id, barcode, name, description, category_id, supplier_id,
                cost_price, sell_price, iva_rate, stock_qty, min_stock,
                is_active, created_at, updated_at
         FROM products WHERE barcode = ?1 AND is_active = 1",
        [barcode],
        |row| {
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
        },
    )
    .map_err(|_| AppError::NotFound(format!("Product with barcode '{}' not found", barcode)))
}

pub fn get_product_by_id(conn: &Connection, id: &str) -> AppResult<Product> {
    conn.query_row(
        "SELECT id, barcode, name, description, category_id, supplier_id,
                cost_price, sell_price, iva_rate, stock_qty, min_stock,
                is_active, created_at, updated_at
         FROM products WHERE id = ?1",
        [id],
        |row| {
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
        },
    )
    .map_err(|_| AppError::NotFound(format!("Product '{}' not found", id)))
}

pub fn create_product(conn: &Connection, input: NewProduct) -> AppResult<Product> {
    let id = Uuid::new_v4().to_string();

    // Validate barcode uniqueness if provided
    if let Some(ref barcode) = input.barcode {
        if !barcode.is_empty() {
            let exists: bool = conn
                .query_row(
                    "SELECT COUNT(*) > 0 FROM products WHERE barcode = ?1",
                    [barcode],
                    |row| row.get(0),
                )?;
            if exists {
                return Err(AppError::InvalidInput(format!(
                    "A product with barcode '{}' already exists",
                    barcode
                )));
            }
        }
    }

    conn.execute(
        "INSERT INTO products (id, barcode, name, description, category_id, supplier_id,
                               cost_price, sell_price, iva_rate, stock_qty, min_stock)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        rusqlite::params![
            id,
            input.barcode,
            input.name,
            input.description,
            input.category_id,
            input.supplier_id,
            input.cost_price,
            input.sell_price,
            input.iva_rate,
            input.stock_qty,
            input.min_stock,
        ],
    )?;

    get_product_by_id(conn, &id)
}

pub fn update_product(conn: &Connection, input: UpdateProduct) -> AppResult<Product> {
    // Verify product exists
    let _existing = get_product_by_id(conn, &input.id)?;

    let mut updates = Vec::new();
    let mut params: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();

    macro_rules! add_update {
        ($field:ident, $col:expr) => {
            if let Some(ref val) = input.$field {
                let idx = params.len() + 1;
                updates.push(format!("{} = ?{}", $col, idx));
                params.push(Box::new(val.clone()));
            }
        };
    }

    add_update!(barcode, "barcode");
    add_update!(name, "name");
    add_update!(description, "description");
    add_update!(category_id, "category_id");
    add_update!(supplier_id, "supplier_id");
    add_update!(cost_price, "cost_price");
    add_update!(sell_price, "sell_price");
    add_update!(iva_rate, "iva_rate");

    if let Some(qty) = input.stock_qty {
        let idx = params.len() + 1;
        updates.push(format!("stock_qty = ?{}", idx));
        params.push(Box::new(qty));
    }

    if let Some(min) = input.min_stock {
        let idx = params.len() + 1;
        updates.push(format!("min_stock = ?{}", idx));
        params.push(Box::new(min));
    }

    if let Some(active) = input.is_active {
        let idx = params.len() + 1;
        updates.push(format!("is_active = ?{}", idx));
        params.push(Box::new(active as i32));
    }

    if updates.is_empty() {
        return get_product_by_id(conn, &input.id);
    }

    // Always update the updated_at timestamp
    updates.push("updated_at = datetime('now')".to_string());

    let id_idx = params.len() + 1;
    let sql = format!(
        "UPDATE products SET {} WHERE id = ?{}",
        updates.join(", "),
        id_idx
    );
    params.push(Box::new(input.id.clone()));

    let param_refs: Vec<&dyn rusqlite::types::ToSql> = params.iter().map(|p| p.as_ref()).collect();
    conn.execute(&sql, param_refs.as_slice())?;

    get_product_by_id(conn, &input.id)
}

pub fn toggle_product_active(conn: &Connection, id: &str) -> AppResult<Product> {
    let product = get_product_by_id(conn, id)?;
    let new_active = !product.is_active;

    conn.execute(
        "UPDATE products SET is_active = ?1, updated_at = datetime('now') WHERE id = ?2",
        rusqlite::params![new_active as i32, id],
    )?;

    get_product_by_id(conn, id)
}
