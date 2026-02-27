use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Customer {
    pub id: String,
    pub name: String,
    pub phone: Option<String>,
    /// Current outstanding balance (fiado debt) as decimal string
    pub balance: String,
    /// Maximum credit allowed as decimal string
    pub credit_limit: String,
    pub notes: Option<String>,
    pub is_active: bool,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct NewCustomer {
    pub name: String,
    pub phone: Option<String>,
    pub credit_limit: String,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateCustomer {
    pub id: String,
    pub name: Option<String>,
    pub phone: Option<String>,
    pub credit_limit: Option<String>,
    pub notes: Option<String>,
    pub is_active: Option<bool>,
}
