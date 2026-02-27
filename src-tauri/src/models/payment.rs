use serde::{Deserialize, Serialize};

/// A payment made by a customer against their fiado balance.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Payment {
    pub id: String,
    pub customer_id: String,
    pub amount: String,
    pub method: String,
    pub notes: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct NewPayment {
    pub customer_id: String,
    pub amount: String,
    pub method: String,
    pub notes: Option<String>,
}
