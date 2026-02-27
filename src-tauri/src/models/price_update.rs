use serde::{Deserialize, Serialize};

/// Scope for a bulk price update operation.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum PriceUpdateScope {
    AllProducts,
    ByCategory(String),
    BySupplier(String),
}

/// Rounding rule for price adjustments.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum RoundingRule {
    /// No rounding, keep exact result
    None,
    /// Round to nearest $5
    Nearest5,
    /// Round to nearest $10
    Nearest10,
}

/// Record of a bulk price update (audit trail).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PriceUpdate {
    pub id: String,
    pub scope: String,
    pub scope_id: Option<String>,
    pub percentage: String,
    pub rounding_rule: String,
    pub products_affected: i32,
    pub applied_at: String,
}

/// DTO for requesting a bulk price update.
#[derive(Debug, Deserialize)]
pub struct BulkPriceUpdateRequest {
    pub scope: PriceUpdateScope,
    pub percentage: String,
    pub rounding_rule: RoundingRule,
}

/// Preview of products that would be affected by a bulk price update.
#[derive(Debug, Serialize)]
pub struct PriceUpdatePreview {
    pub product_id: String,
    pub product_name: String,
    pub current_price: String,
    pub new_price: String,
}
