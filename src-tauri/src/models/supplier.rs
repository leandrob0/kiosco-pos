use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Supplier {
    pub id: String,
    pub name: String,
    pub contact_info: Option<String>,
    pub phone: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct NewSupplier {
    pub name: String,
    pub contact_info: Option<String>,
    pub phone: Option<String>,
}
