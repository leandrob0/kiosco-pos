use tauri::State;

use crate::db::Database;
use crate::error::AppError;
use crate::models::sale::{DailySummary, NewSale, Sale, SaleItem};
use crate::services::sale_service;

#[tauri::command]
pub fn cmd_create_sale(db: State<Database>, input: NewSale) -> Result<Sale, AppError> {
    let conn = db.conn.lock().unwrap();
    sale_service::create_sale(&conn, input)
}

#[tauri::command]
pub fn cmd_get_sale(db: State<Database>, id: String) -> Result<Sale, AppError> {
    let conn = db.conn.lock().unwrap();
    sale_service::get_sale_by_id(&conn, &id)
}

#[tauri::command]
pub fn cmd_get_sale_items(db: State<Database>, sale_id: String) -> Result<Vec<SaleItem>, AppError> {
    let conn = db.conn.lock().unwrap();
    sale_service::get_sale_items(&conn, &sale_id)
}

#[tauri::command]
pub fn cmd_get_daily_sales(db: State<Database>, date: String) -> Result<Vec<Sale>, AppError> {
    let conn = db.conn.lock().unwrap();
    sale_service::get_daily_sales(&conn, &date)
}

#[tauri::command]
pub fn cmd_get_daily_summary(db: State<Database>, date: String) -> Result<DailySummary, AppError> {
    let conn = db.conn.lock().unwrap();
    sale_service::get_daily_summary(&conn, &date)
}
