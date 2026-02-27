use rusqlite::Connection;
use rust_decimal::Decimal;
use std::str::FromStr;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::customer::{Customer, NewCustomer, UpdateCustomer};
use crate::models::payment::{NewPayment, Payment};
use crate::models::sale::Sale;

pub fn list_customers(conn: &Connection, active_only: bool) -> AppResult<Vec<Customer>> {
    let sql = if active_only {
        "SELECT id, name, phone, balance, credit_limit, notes, is_active, created_at
         FROM customers WHERE is_active = 1 ORDER BY name"
    } else {
        "SELECT id, name, phone, balance, credit_limit, notes, is_active, created_at
         FROM customers ORDER BY name"
    };

    let mut stmt = conn.prepare(sql)?;
    let customers = stmt
        .query_map([], |row| {
            Ok(Customer {
                id: row.get(0)?,
                name: row.get(1)?,
                phone: row.get(2)?,
                balance: row.get(3)?,
                credit_limit: row.get(4)?,
                notes: row.get(5)?,
                is_active: row.get(6)?,
                created_at: row.get(7)?,
            })
        })?
        .filter_map(|r| r.ok())
        .collect();
    Ok(customers)
}

pub fn get_customer_by_id(conn: &Connection, id: &str) -> AppResult<Customer> {
    conn.query_row(
        "SELECT id, name, phone, balance, credit_limit, notes, is_active, created_at
         FROM customers WHERE id = ?1",
        [id],
        |row| {
            Ok(Customer {
                id: row.get(0)?,
                name: row.get(1)?,
                phone: row.get(2)?,
                balance: row.get(3)?,
                credit_limit: row.get(4)?,
                notes: row.get(5)?,
                is_active: row.get(6)?,
                created_at: row.get(7)?,
            })
        },
    )
    .map_err(|_| AppError::NotFound(format!("Customer '{}' not found", id)))
}

pub fn create_customer(conn: &Connection, input: NewCustomer) -> AppResult<Customer> {
    let id = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT INTO customers (id, name, phone, credit_limit, notes) VALUES (?1, ?2, ?3, ?4, ?5)",
        rusqlite::params![id, input.name, input.phone, input.credit_limit, input.notes],
    )?;

    get_customer_by_id(conn, &id)
}

pub fn update_customer(conn: &Connection, input: UpdateCustomer) -> AppResult<Customer> {
    let _existing = get_customer_by_id(conn, &input.id)?;

    if let Some(ref name) = input.name {
        conn.execute("UPDATE customers SET name = ?1 WHERE id = ?2", rusqlite::params![name, input.id])?;
    }
    if let Some(ref phone) = input.phone {
        conn.execute("UPDATE customers SET phone = ?1 WHERE id = ?2", rusqlite::params![phone, input.id])?;
    }
    if let Some(ref limit) = input.credit_limit {
        conn.execute("UPDATE customers SET credit_limit = ?1 WHERE id = ?2", rusqlite::params![limit, input.id])?;
    }
    if let Some(ref notes) = input.notes {
        conn.execute("UPDATE customers SET notes = ?1 WHERE id = ?2", rusqlite::params![notes, input.id])?;
    }
    if let Some(active) = input.is_active {
        conn.execute("UPDATE customers SET is_active = ?1 WHERE id = ?2", rusqlite::params![active as i32, input.id])?;
    }

    get_customer_by_id(conn, &input.id)
}

/// Register a payment against a customer's fiado balance.
pub fn register_payment(conn: &Connection, input: NewPayment) -> AppResult<Payment> {
    let customer = get_customer_by_id(conn, &input.customer_id)?;

    let amount = Decimal::from_str(&input.amount)
        .map_err(|_| AppError::InvalidInput("Invalid payment amount".to_string()))?;
    let balance = Decimal::from_str(&customer.balance).unwrap_or(Decimal::ZERO);

    if amount <= Decimal::ZERO {
        return Err(AppError::InvalidInput("Payment amount must be positive".to_string()));
    }

    if amount > balance {
        return Err(AppError::InvalidInput(format!(
            "Payment amount ({}) exceeds outstanding balance ({})",
            amount, balance
        )));
    }

    let new_balance = balance - amount;
    let payment_id = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT INTO payments (id, customer_id, amount, method, notes) VALUES (?1, ?2, ?3, ?4, ?5)",
        rusqlite::params![payment_id, input.customer_id, input.amount, input.method, input.notes],
    )?;

    conn.execute(
        "UPDATE customers SET balance = ?1 WHERE id = ?2",
        rusqlite::params![new_balance.to_string(), input.customer_id],
    )?;

    conn.query_row(
        "SELECT id, customer_id, amount, method, notes, created_at FROM payments WHERE id = ?1",
        [&payment_id],
        |row| {
            Ok(Payment {
                id: row.get(0)?,
                customer_id: row.get(1)?,
                amount: row.get(2)?,
                method: row.get(3)?,
                notes: row.get(4)?,
                created_at: row.get(5)?,
            })
        },
    )
    .map_err(|e| AppError::DatabaseError(e.to_string()))
}

/// Get the full ledger (fiado sales + payments) for a customer.
pub fn get_customer_ledger(conn: &Connection, customer_id: &str) -> AppResult<Vec<Sale>> {
    let _customer = get_customer_by_id(conn, customer_id)?;

    let mut stmt = conn.prepare(
        "SELECT id, session_id, customer_id, payment_method, subtotal, iva_total, total, is_fiado, created_at
         FROM sales WHERE customer_id = ?1 AND is_fiado = 1
         ORDER BY created_at DESC"
    )?;

    let sales = stmt
        .query_map([customer_id], |row| {
            Ok(Sale {
                id: row.get(0)?,
                session_id: row.get(1)?,
                customer_id: row.get(2)?,
                payment_method: row.get(3)?,
                subtotal: row.get(4)?,
                iva_total: row.get(5)?,
                total: row.get(6)?,
                is_fiado: row.get(7)?,
                created_at: row.get(8)?,
            })
        })?
        .filter_map(|r| r.ok())
        .collect();

    Ok(sales)
}

/// Get all payments made by a customer.
pub fn get_customer_payments(conn: &Connection, customer_id: &str) -> AppResult<Vec<Payment>> {
    let _customer = get_customer_by_id(conn, customer_id)?;

    let mut stmt = conn.prepare(
        "SELECT id, customer_id, amount, method, notes, created_at
         FROM payments WHERE customer_id = ?1 ORDER BY created_at DESC"
    )?;

    let payments = stmt
        .query_map([customer_id], |row| {
            Ok(Payment {
                id: row.get(0)?,
                customer_id: row.get(1)?,
                amount: row.get(2)?,
                method: row.get(3)?,
                notes: row.get(4)?,
                created_at: row.get(5)?,
            })
        })?
        .filter_map(|r| r.ok())
        .collect();

    Ok(payments)
}
