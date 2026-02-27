use tauri::State;

use crate::db::Database;
use crate::error::AppError;
use crate::models::price_update::{BulkPriceUpdateRequest, PriceUpdate, PriceUpdatePreview};
use crate::services::pricing_service;

#[tauri::command]
pub fn cmd_preview_price_update(
    db: State<Database>,
    request: BulkPriceUpdateRequest,
) -> Result<Vec<PriceUpdatePreview>, AppError> {
    let conn = db.conn.lock().unwrap();
    pricing_service::preview_bulk_update(&conn, &request)
}

#[tauri::command]
pub fn cmd_apply_price_update(
    db: State<Database>,
    request: BulkPriceUpdateRequest,
) -> Result<PriceUpdate, AppError> {
    let conn = db.conn.lock().unwrap();
    pricing_service::apply_bulk_update(&conn, request)
}

#[tauri::command]
pub fn cmd_get_price_update_history(db: State<Database>) -> Result<Vec<PriceUpdate>, AppError> {
    let conn = db.conn.lock().unwrap();
    pricing_service::get_price_update_history(&conn)
}
