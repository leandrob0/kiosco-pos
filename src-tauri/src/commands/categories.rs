use tauri::State;

use crate::db::Database;
use crate::error::AppError;
use crate::models::category::{Category, NewCategory, UpdateCategory};
use crate::services::category_service;

#[tauri::command]
pub fn cmd_list_categories(db: State<Database>) -> Result<Vec<Category>, AppError> {
    let conn = db.conn.lock().unwrap();
    category_service::list_categories(&conn)
}

#[tauri::command]
pub fn cmd_create_category(db: State<Database>, input: NewCategory) -> Result<Category, AppError> {
    let conn = db.conn.lock().unwrap();
    category_service::create_category(&conn, input)
}

#[tauri::command]
pub fn cmd_update_category(db: State<Database>, input: UpdateCategory) -> Result<Category, AppError> {
    let conn = db.conn.lock().unwrap();
    category_service::update_category(&conn, input)
}

#[tauri::command]
pub fn cmd_delete_category(db: State<Database>, id: String) -> Result<(), AppError> {
    let conn = db.conn.lock().unwrap();
    category_service::delete_category(&conn, &id)
}
