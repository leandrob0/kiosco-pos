use tauri::State;

use crate::db::Database;
use crate::error::AppError;
use crate::models::product::Product;
use crate::services::inventory_service;

#[tauri::command]
pub fn cmd_adjust_stock(db: State<Database>, product_id: String, delta: i32) -> Result<Product, AppError> {
    let conn = db.conn.lock().unwrap();
    inventory_service::adjust_stock(&conn, &product_id, delta)
}

#[tauri::command]
pub fn cmd_get_low_stock(db: State<Database>) -> Result<Vec<Product>, AppError> {
    let conn = db.conn.lock().unwrap();
    inventory_service::get_low_stock_products(&conn)
}
