use tauri::State;

use crate::db::Database;
use crate::error::AppError;
use crate::services::report_service::{self, CategorySales, TopProduct};

#[tauri::command]
pub fn cmd_top_products(
    db: State<Database>,
    date_from: String,
    date_to: String,
    limit: i32,
) -> Result<Vec<TopProduct>, AppError> {
    let conn = db.conn.lock().unwrap();
    report_service::top_products(&conn, &date_from, &date_to, limit)
}

#[tauri::command]
pub fn cmd_sales_by_category(
    db: State<Database>,
    date_from: String,
    date_to: String,
) -> Result<Vec<CategorySales>, AppError> {
    let conn = db.conn.lock().unwrap();
    report_service::sales_by_category(&conn, &date_from, &date_to)
}
