use tauri::State;

use crate::db::Database;
use crate::error::AppError;
use crate::models::payment::{NewPayment, Payment};
use crate::models::sale::Sale;
use crate::services::fiado_service;

#[tauri::command]
pub fn cmd_register_payment(db: State<Database>, input: NewPayment) -> Result<Payment, AppError> {
    let conn = db.conn.lock().unwrap();
    fiado_service::register_payment(&conn, input)
}

#[tauri::command]
pub fn cmd_get_customer_ledger(db: State<Database>, customer_id: String) -> Result<Vec<Sale>, AppError> {
    let conn = db.conn.lock().unwrap();
    fiado_service::get_customer_ledger(&conn, &customer_id)
}

#[tauri::command]
pub fn cmd_get_customer_payments(db: State<Database>, customer_id: String) -> Result<Vec<Payment>, AppError> {
    let conn = db.conn.lock().unwrap();
    fiado_service::get_customer_payments(&conn, &customer_id)
}
