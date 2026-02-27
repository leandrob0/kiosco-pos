use serde::{Deserialize, Serialize};

/// A cash register session (apertura/cierre de caja).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CashSession {
    pub id: String,
    pub opened_at: String,
    pub closed_at: Option<String>,
    /// The amount of cash counted when opening the register
    pub opening_cash: String,
    /// The amount of cash counted when closing the register
    pub closing_cash: Option<String>,
    /// The expected cash amount based on sales made during the session
    pub expected_cash: Option<String>,
    /// Difference between closing_cash and expected_cash
    pub difference: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct OpenSession {
    pub opening_cash: String,
}

#[derive(Debug, Deserialize)]
pub struct CloseSession {
    pub closing_cash: String,
    pub notes: Option<String>,
}
