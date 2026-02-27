pub mod commands;
pub mod db;
pub mod error;
pub mod models;
pub mod services;

use db::Database;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // Create database in the app's data directory
            let app_dir = app
                .path()
                .app_data_dir()
                .expect("Failed to get app data directory");

            std::fs::create_dir_all(&app_dir).expect("Failed to create app data directory");

            let db_path = app_dir.join("kioscopos.db");
            let db_path_str = db_path.to_string_lossy().to_string();

            let database = Database::new(&db_path_str)
                .expect("Failed to initialize database");

            app.manage(database);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Categories
            commands::categories::cmd_list_categories,
            commands::categories::cmd_create_category,
            commands::categories::cmd_update_category,
            commands::categories::cmd_delete_category,
            // Products
            commands::products::cmd_list_products,
            commands::products::cmd_get_product_by_barcode,
            commands::products::cmd_get_product_by_id,
            commands::products::cmd_create_product,
            commands::products::cmd_update_product,
            commands::products::cmd_toggle_product_active,
            // Sales
            commands::sales::cmd_create_sale,
            commands::sales::cmd_get_sale,
            commands::sales::cmd_get_sale_items,
            commands::sales::cmd_get_daily_sales,
            commands::sales::cmd_get_daily_summary,
            // Customers
            commands::customers::cmd_list_customers,
            commands::customers::cmd_get_customer,
            commands::customers::cmd_create_customer,
            commands::customers::cmd_update_customer,
            // Fiado
            commands::fiado::cmd_register_payment,
            commands::fiado::cmd_get_customer_ledger,
            commands::fiado::cmd_get_customer_payments,
            // Inventory
            commands::inventory::cmd_adjust_stock,
            commands::inventory::cmd_get_low_stock,
            // Pricing
            commands::pricing::cmd_preview_price_update,
            commands::pricing::cmd_apply_price_update,
            commands::pricing::cmd_get_price_update_history,
            // Cash Register
            commands::cash_register::cmd_open_caja,
            commands::cash_register::cmd_close_caja,
            commands::cash_register::cmd_get_active_session,
            commands::cash_register::cmd_get_session_history,
            // Reports
            commands::reports::cmd_top_products,
            commands::reports::cmd_sales_by_category,
        ])
        .run(tauri::generate_context!())
        .expect("error while running KioscoPOS");
}
