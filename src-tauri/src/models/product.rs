use serde::{Deserialize, Serialize};

/// A product in the kiosco inventory.
/// Monetary values are stored as strings (rust_decimal serializes with serde-with-str).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Product {
    pub id: String,
    pub barcode: Option<String>,
    pub name: String,
    pub description: Option<String>,
    pub category_id: Option<String>,
    pub supplier_id: Option<String>,
    /// Cost price as a decimal string, e.g. "150.50"
    pub cost_price: String,
    /// Selling price as a decimal string, e.g. "250.00"
    pub sell_price: String,
    /// IVA rate as a decimal string: "0", "10.5", "21", or "27"
    pub iva_rate: String,
    pub stock_qty: i32,
    pub min_stock: i32,
    pub is_active: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize)]
pub struct NewProduct {
    pub barcode: Option<String>,
    pub name: String,
    pub description: Option<String>,
    pub category_id: Option<String>,
    pub supplier_id: Option<String>,
    pub cost_price: String,
    pub sell_price: String,
    pub iva_rate: String,
    pub stock_qty: i32,
    pub min_stock: i32,
}

#[derive(Debug, Deserialize)]
pub struct UpdateProduct {
    pub id: String,
    pub barcode: Option<String>,
    pub name: Option<String>,
    pub description: Option<String>,
    pub category_id: Option<String>,
    pub supplier_id: Option<String>,
    pub cost_price: Option<String>,
    pub sell_price: Option<String>,
    pub iva_rate: Option<String>,
    pub stock_qty: Option<i32>,
    pub min_stock: Option<i32>,
    pub is_active: Option<bool>,
}

#[derive(Debug, Default, Deserialize)]
pub struct ProductFilter {
    pub search: Option<String>,
    pub category_id: Option<String>,
    pub supplier_id: Option<String>,
    pub low_stock_only: Option<bool>,
    pub active_only: Option<bool>,
}
