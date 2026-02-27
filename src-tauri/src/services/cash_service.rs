use rusqlite::Connection;
use rust_decimal::Decimal;
use std::str::FromStr;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::cash_session::{CashSession, CloseSession, OpenSession};

/// Open a new cash register session.
pub fn open_session(conn: &Connection, input: OpenSession) -> AppResult<CashSession> {
    // Check if there's already an open session
    let has_open: bool = conn
        .query_row(
            "SELECT COUNT(*) > 0 FROM cash_sessions WHERE closed_at IS NULL",
            [],
            |row| row.get(0),
        )?;

    if has_open {
        return Err(AppError::CajaAlreadyOpen);
    }

    // Validate opening cash is a valid decimal
    Decimal::from_str(&input.opening_cash)
        .map_err(|_| AppError::InvalidInput("Invalid opening cash amount".to_string()))?;

    let id = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT INTO cash_sessions (id, opening_cash) VALUES (?1, ?2)",
        rusqlite::params![id, input.opening_cash],
    )?;

    get_session_by_id(conn, &id)
}

/// Close the currently open cash register session.
pub fn close_session(conn: &Connection, input: CloseSession) -> AppResult<CashSession> {
    let session_id: String = conn
        .query_row(
            "SELECT id FROM cash_sessions WHERE closed_at IS NULL ORDER BY opened_at DESC LIMIT 1",
            [],
            |row| row.get(0),
        )
        .map_err(|_| AppError::CajaNotOpen)?;

    let closing_cash = Decimal::from_str(&input.closing_cash)
        .map_err(|_| AppError::InvalidInput("Invalid closing cash amount".to_string()))?;

    // Calculate expected cash: opening_cash + cash sales during this session
    let opening_cash: String = conn
        .query_row(
            "SELECT opening_cash FROM cash_sessions WHERE id = ?1",
            [&session_id],
            |row| row.get(0),
        )?;

    let opening = Decimal::from_str(&opening_cash)
        .unwrap_or(Decimal::ZERO);

    let cash_sales_total: f64 = conn
        .query_row(
            "SELECT COALESCE(SUM(CAST(total AS REAL)), 0)
             FROM sales
             WHERE session_id = ?1 AND payment_method = 'cash'",
            [&session_id],
            |row| row.get(0),
        )
        .unwrap_or(0.0);

    let cash_sales = Decimal::from_str(&format!("{:.2}", cash_sales_total))
        .unwrap_or(Decimal::ZERO);

    let expected_cash = opening + cash_sales;
    let difference = closing_cash - expected_cash;

    conn.execute(
        "UPDATE cash_sessions SET
            closed_at = datetime('now'),
            closing_cash = ?1,
            expected_cash = ?2,
            difference = ?3,
            notes = ?4
         WHERE id = ?5",
        rusqlite::params![
            closing_cash.to_string(),
            expected_cash.to_string(),
            difference.to_string(),
            input.notes,
            session_id,
        ],
    )?;

    get_session_by_id(conn, &session_id)
}

/// Get the currently active (open) cash session.
pub fn get_active_session(conn: &Connection) -> AppResult<Option<CashSession>> {
    let result = conn.query_row(
        "SELECT id, opened_at, closed_at, opening_cash, closing_cash, expected_cash, difference, notes
         FROM cash_sessions WHERE closed_at IS NULL ORDER BY opened_at DESC LIMIT 1",
        [],
        |row| {
            Ok(CashSession {
                id: row.get(0)?,
                opened_at: row.get(1)?,
                closed_at: row.get(2)?,
                opening_cash: row.get(3)?,
                closing_cash: row.get(4)?,
                expected_cash: row.get(5)?,
                difference: row.get(6)?,
                notes: row.get(7)?,
            })
        },
    );

    match result {
        Ok(session) => Ok(Some(session)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(e) => Err(AppError::DatabaseError(e.to_string())),
    }
}

fn get_session_by_id(conn: &Connection, id: &str) -> AppResult<CashSession> {
    conn.query_row(
        "SELECT id, opened_at, closed_at, opening_cash, closing_cash, expected_cash, difference, notes
         FROM cash_sessions WHERE id = ?1",
        [id],
        |row| {
            Ok(CashSession {
                id: row.get(0)?,
                opened_at: row.get(1)?,
                closed_at: row.get(2)?,
                opening_cash: row.get(3)?,
                closing_cash: row.get(4)?,
                expected_cash: row.get(5)?,
                difference: row.get(6)?,
                notes: row.get(7)?,
            })
        },
    )
    .map_err(|_| AppError::NotFound(format!("Cash session '{}' not found", id)))
}

/// Get session history (most recent first).
pub fn get_session_history(conn: &Connection, limit: i32) -> AppResult<Vec<CashSession>> {
    let mut stmt = conn.prepare(
        "SELECT id, opened_at, closed_at, opening_cash, closing_cash, expected_cash, difference, notes
         FROM cash_sessions ORDER BY opened_at DESC LIMIT ?1"
    )?;

    let sessions = stmt
        .query_map([limit], |row| {
            Ok(CashSession {
                id: row.get(0)?,
                opened_at: row.get(1)?,
                closed_at: row.get(2)?,
                opening_cash: row.get(3)?,
                closing_cash: row.get(4)?,
                expected_cash: row.get(5)?,
                difference: row.get(6)?,
                notes: row.get(7)?,
            })
        })?
        .filter_map(|r| r.ok())
        .collect();

    Ok(sessions)
}
