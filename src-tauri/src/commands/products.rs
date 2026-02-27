use tauri::State;

use crate::db::Database;
use crate::error::AppError;
use crate::models::product::{NewProduct, Product, ProductFilter, UpdateProduct};
use crate::services::product_service;

#[tauri::command]
pub fn cmd_list_products(db: State<Database>, filter: ProductFilter) -> Result<Vec<Product>, AppError> {
    let conn = db.conn.lock().unwrap();
    product_service::list_products(&conn, filter)
}

#[tauri::command]
pub fn cmd_get_product_by_barcode(db: State<Database>, barcode: String) -> Result<Product, AppError> {
    let conn = db.conn.lock().unwrap();
    product_service::get_product_by_barcode(&conn, &barcode)
}

#[tauri::command]
pub fn cmd_get_product_by_id(db: State<Database>, id: String) -> Result<Product, AppError> {
    let conn = db.conn.lock().unwrap();
    product_service::get_product_by_id(&conn, &id)
}

#[tauri::command]
pub fn cmd_create_product(db: State<Database>, input: NewProduct) -> Result<Product, AppError> {
    let conn = db.conn.lock().unwrap();
    product_service::create_product(&conn, input)
}

#[tauri::command]
pub fn cmd_update_product(db: State<Database>, input: UpdateProduct) -> Result<Product, AppError> {
    let conn = db.conn.lock().unwrap();
    product_service::update_product(&conn, input)
}

#[tauri::command]
pub fn cmd_toggle_product_active(db: State<Database>, id: String) -> Result<Product, AppError> {
    let conn = db.conn.lock().unwrap();
    product_service::toggle_product_active(&conn, &id)
}
