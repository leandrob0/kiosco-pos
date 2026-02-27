use tauri::State;

use crate::db::Database;
use crate::error::AppError;
use crate::models::customer::{Customer, NewCustomer, UpdateCustomer};
use crate::services::fiado_service;

#[tauri::command]
pub fn cmd_list_customers(db: State<Database>, active_only: bool) -> Result<Vec<Customer>, AppError> {
    let conn = db.conn.lock().unwrap();
    fiado_service::list_customers(&conn, active_only)
}

#[tauri::command]
pub fn cmd_get_customer(db: State<Database>, id: String) -> Result<Customer, AppError> {
    let conn = db.conn.lock().unwrap();
    fiado_service::get_customer_by_id(&conn, &id)
}

#[tauri::command]
pub fn cmd_create_customer(db: State<Database>, input: NewCustomer) -> Result<Customer, AppError> {
    let conn = db.conn.lock().unwrap();
    fiado_service::create_customer(&conn, input)
}

#[tauri::command]
pub fn cmd_update_customer(db: State<Database>, input: UpdateCustomer) -> Result<Customer, AppError> {
    let conn = db.conn.lock().unwrap();
    fiado_service::update_customer(&conn, input)
}
