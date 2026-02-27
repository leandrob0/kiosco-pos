pub mod migrations;

use rusqlite::Connection;
use std::sync::Mutex;

use crate::error::AppResult;

/// Managed database state wrapped in a Mutex for thread-safe access.
/// Tauri manages this as app state, shared across all commands.
pub struct Database {
    pub conn: Mutex<Connection>,
}

impl Database {
    /// Create a new Database instance, opening or creating the SQLite file
    /// at the given path, and running all pending migrations.
    pub fn new(db_path: &str) -> AppResult<Self> {
        let conn = Connection::open(db_path)?;

        // Enable WAL mode for better concurrent read performance
        conn.execute_batch("PRAGMA journal_mode=WAL;")?;
        // Enable foreign key enforcement
        conn.execute_batch("PRAGMA foreign_keys=ON;")?;

        let db = Database {
            conn: Mutex::new(conn),
        };

        // Run migrations
        {
            let conn = db.conn.lock().unwrap();
            migrations::run_migrations(&conn)?;
        }

        Ok(db)
    }

    /// Create an in-memory database for testing.
    #[cfg(test)]
    pub fn new_in_memory() -> AppResult<Self> {
        let conn = Connection::open_in_memory()?;
        conn.execute_batch("PRAGMA foreign_keys=ON;")?;

        let db = Database {
            conn: Mutex::new(conn),
        };

        {
            let conn = db.conn.lock().unwrap();
            migrations::run_migrations(&conn)?;
        }

        Ok(db)
    }
}
