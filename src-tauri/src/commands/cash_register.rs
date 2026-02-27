use tauri::State;

use crate::db::Database;
use crate::error::AppError;
use crate::models::cash_session::{CashSession, CloseSession, OpenSession};
use crate::services::cash_service;

#[tauri::command]
pub fn cmd_open_caja(db: State<Database>, input: OpenSession) -> Result<CashSession, AppError> {
    let conn = db.conn.lock().unwrap();
    cash_service::open_session(&conn, input)
}

#[tauri::command]
pub fn cmd_close_caja(db: State<Database>, input: CloseSession) -> Result<CashSession, AppError> {
    let conn = db.conn.lock().unwrap();
    cash_service::close_session(&conn, input)
}

#[tauri::command]
pub fn cmd_get_active_session(db: State<Database>) -> Result<Option<CashSession>, AppError> {
    let conn = db.conn.lock().unwrap();
    cash_service::get_active_session(&conn)
}

#[tauri::command]
pub fn cmd_get_session_history(db: State<Database>, limit: i32) -> Result<Vec<CashSession>, AppError> {
    let conn = db.conn.lock().unwrap();
    cash_service::get_session_history(&conn, limit)
}
