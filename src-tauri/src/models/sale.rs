use serde::{Deserialize, Serialize};

/// Payment method used for a sale.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub enum PaymentMethod {
    Cash,
    MercadoPago,
    Transfer,
    Card,
    Fiado,
}

impl PaymentMethod {
    pub fn as_str(&self) -> &'static str {
        match self {
            PaymentMethod::Cash => "cash",
            PaymentMethod::MercadoPago => "mercadopago",
            PaymentMethod::Transfer => "transfer",
            PaymentMethod::Card => "card",
            PaymentMethod::Fiado => "fiado",
        }
    }

    pub fn from_str(s: &str) -> Option<Self> {
        match s {
            "cash" => Some(PaymentMethod::Cash),
            "mercadopago" => Some(PaymentMethod::MercadoPago),
            "transfer" => Some(PaymentMethod::Transfer),
            "card" => Some(PaymentMethod::Card),
            "fiado" => Some(PaymentMethod::Fiado),
            _ => None,
        }
    }
}

/// A completed sale transaction.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Sale {
    pub id: String,
    pub session_id: String,
    pub customer_id: Option<String>,
    pub payment_method: String,
    pub subtotal: String,
    pub iva_total: String,
    pub total: String,
    pub is_fiado: bool,
    pub created_at: String,
}

/// A line item within a sale.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SaleItem {
    pub id: String,
    pub sale_id: String,
    pub product_id: String,
    pub product_name: String,
    pub quantity: i32,
    pub unit_price: String,
    pub iva_rate: String,
    pub subtotal: String,
}

/// DTO for creating a new sale from the POS.
#[derive(Debug, Deserialize)]
pub struct NewSale {
    pub payment_method: String,
    pub customer_id: Option<String>,
    pub items: Vec<NewSaleItem>,
}

#[derive(Debug, Deserialize)]
pub struct NewSaleItem {
    pub product_id: String,
    pub quantity: i32,
}

/// Summary of daily sales totals.
#[derive(Debug, Serialize)]
pub struct DailySummary {
    pub date: String,
    pub total_sales: i32,
    pub total_revenue: String,
    pub total_iva: String,
    pub cash_total: String,
    pub digital_total: String,
    pub fiado_total: String,
}
