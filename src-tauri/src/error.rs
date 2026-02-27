use serde::Serialize;

/// Central error type for the KioscoPOS application.
/// All Tauri commands return `Result<T, AppError>`.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("Not found: {0}")]
    NotFound(String),

    #[error("Invalid input: {0}")]
    InvalidInput(String),

    #[error("Database error: {0}")]
    DatabaseError(String),

    #[error("Insufficient stock for product '{product_name}': requested {requested}, available {available}")]
    InsufficientStock {
        product_name: String,
        requested: i32,
        available: i32,
    },

    #[error("Cash register is not open. Open a session before making sales.")]
    CajaNotOpen,

    #[error("Cash register session is already open. Close the current session first.")]
    CajaAlreadyOpen,

    #[error("Customer '{0}' has exceeded their credit limit.")]
    CreditLimitExceeded(String),

    #[error("Internal error: {0}")]
    Internal(String),
}

/// Make AppError serializable for Tauri IPC.
impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}

impl From<rusqlite::Error> for AppError {
    fn from(err: rusqlite::Error) -> Self {
        AppError::DatabaseError(err.to_string())
    }
}

/// Result type alias used throughout the application.
pub type AppResult<T> = Result<T, AppError>;
