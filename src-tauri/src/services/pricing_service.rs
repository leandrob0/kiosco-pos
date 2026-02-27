use rusqlite::Connection;
use rust_decimal::Decimal;

use std::str::FromStr;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::price_update::{
    BulkPriceUpdateRequest, PriceUpdate, PriceUpdatePreview, PriceUpdateScope, RoundingRule,
};

/// Round a price according to the specified rounding rule.
/// This is essential for Argentina where prices are typically rounded
/// to "friendly" numbers during inflation adjustments.
fn apply_rounding(price: Decimal, rule: &RoundingRule) -> Decimal {
    match rule {
        RoundingRule::None => price.round_dp(2),
        RoundingRule::Nearest5 => {
            let five = Decimal::from(5);
            (price / five).round() * five
        }
        RoundingRule::Nearest10 => {
            let ten = Decimal::from(10);
            (price / ten).round() * ten
        }
    }
}

fn scope_to_string(scope: &PriceUpdateScope) -> String {
    match scope {
        PriceUpdateScope::AllProducts => "all".to_string(),
        PriceUpdateScope::ByCategory(_) => "category".to_string(),
        PriceUpdateScope::BySupplier(_) => "supplier".to_string(),
    }
}

fn scope_id(scope: &PriceUpdateScope) -> Option<String> {
    match scope {
        PriceUpdateScope::AllProducts => None,
        PriceUpdateScope::ByCategory(id) | PriceUpdateScope::BySupplier(id) => Some(id.clone()),
    }
}

fn rounding_to_string(rule: &RoundingRule) -> String {
    match rule {
        RoundingRule::None => "none".to_string(),
        RoundingRule::Nearest5 => "nearest5".to_string(),
        RoundingRule::Nearest10 => "nearest10".to_string(),
    }
}

/// Preview the effect of a bulk price update without applying it.
pub fn preview_bulk_update(
    conn: &Connection,
    request: &BulkPriceUpdateRequest,
) -> AppResult<Vec<PriceUpdatePreview>> {
    let percentage = Decimal::from_str(&request.percentage)
        .map_err(|_| AppError::InvalidInput("Invalid percentage value".to_string()))?;

    let products = get_affected_products(conn, &request.scope)?;
    let multiplier = Decimal::ONE + (percentage / Decimal::from(100));

    let previews = products
        .into_iter()
        .map(|(id, name, current_price_str)| {
            let current = Decimal::from_str(&current_price_str).unwrap_or(Decimal::ZERO);
            let new_price = apply_rounding(current * multiplier, &request.rounding_rule);
            PriceUpdatePreview {
                product_id: id,
                product_name: name,
                current_price: current.to_string(),
                new_price: new_price.to_string(),
            }
        })
        .collect();

    Ok(previews)
}

/// Apply a bulk percentage price update to the specified scope.
/// Creates an audit trail entry and updates all affected products.
pub fn apply_bulk_update(
    conn: &Connection,
    request: BulkPriceUpdateRequest,
) -> AppResult<PriceUpdate> {
    let percentage = Decimal::from_str(&request.percentage)
        .map_err(|_| AppError::InvalidInput("Invalid percentage value".to_string()))?;

    let products = get_affected_products(conn, &request.scope)?;
    let multiplier = Decimal::ONE + (percentage / Decimal::from(100));
    let count = products.len() as i32;

    conn.execute_batch("BEGIN TRANSACTION")?;

    for (id, _name, current_price_str) in &products {
        let current = Decimal::from_str(current_price_str).unwrap_or(Decimal::ZERO);
        let new_price = apply_rounding(current * multiplier, &request.rounding_rule);

        if let Err(e) = conn.execute(
            "UPDATE products SET sell_price = ?1, updated_at = datetime('now') WHERE id = ?2",
            rusqlite::params![new_price.to_string(), id],
        ) {
            conn.execute_batch("ROLLBACK")?;
            return Err(AppError::DatabaseError(e.to_string()));
        }
    }

    let update_id = Uuid::new_v4().to_string();

    if let Err(e) = conn.execute(
        "INSERT INTO price_updates (id, scope, scope_id, percentage, rounding_rule, products_affected)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        rusqlite::params![
            update_id,
            scope_to_string(&request.scope),
            scope_id(&request.scope),
            request.percentage,
            rounding_to_string(&request.rounding_rule),
            count,
        ],
    ) {
        conn.execute_batch("ROLLBACK")?;
        return Err(AppError::DatabaseError(e.to_string()));
    }

    conn.execute_batch("COMMIT")?;

    conn.query_row(
        "SELECT id, scope, scope_id, percentage, rounding_rule, products_affected, applied_at
         FROM price_updates WHERE id = ?1",
        [&update_id],
        |row| {
            Ok(PriceUpdate {
                id: row.get(0)?,
                scope: row.get(1)?,
                scope_id: row.get(2)?,
                percentage: row.get(3)?,
                rounding_rule: row.get(4)?,
                products_affected: row.get(5)?,
                applied_at: row.get(6)?,
            })
        },
    )
    .map_err(|e| AppError::DatabaseError(e.to_string()))
}

/// Get the history of all bulk price updates.
pub fn get_price_update_history(conn: &Connection) -> AppResult<Vec<PriceUpdate>> {
    let mut stmt = conn.prepare(
        "SELECT id, scope, scope_id, percentage, rounding_rule, products_affected, applied_at
         FROM price_updates ORDER BY applied_at DESC"
    )?;

    let updates = stmt
        .query_map([], |row| {
            Ok(PriceUpdate {
                id: row.get(0)?,
                scope: row.get(1)?,
                scope_id: row.get(2)?,
                percentage: row.get(3)?,
                rounding_rule: row.get(4)?,
                products_affected: row.get(5)?,
                applied_at: row.get(6)?,
            })
        })?
        .filter_map(|r| r.ok())
        .collect();

    Ok(updates)
}

/// Get products affected by a scope, returns (id, name, sell_price).
fn get_affected_products(
    conn: &Connection,
    scope: &PriceUpdateScope,
) -> AppResult<Vec<(String, String, String)>> {
    let (sql, param): (&str, Option<String>) = match scope {
        PriceUpdateScope::AllProducts => (
            "SELECT id, name, sell_price FROM products WHERE is_active = 1",
            None,
        ),
        PriceUpdateScope::ByCategory(cat_id) => (
            "SELECT id, name, sell_price FROM products WHERE is_active = 1 AND category_id = ?1",
            Some(cat_id.clone()),
        ),
        PriceUpdateScope::BySupplier(sup_id) => (
            "SELECT id, name, sell_price FROM products WHERE is_active = 1 AND supplier_id = ?1",
            Some(sup_id.clone()),
        ),
    };

    let mut stmt = conn.prepare(sql)?;

    let products = if let Some(ref p) = param {
        stmt.query_map([p], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))?
            .filter_map(|r| r.ok())
            .collect()
    } else {
        stmt.query_map([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))?
            .filter_map(|r| r.ok())
            .collect()
    };

    Ok(products)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_rounding_none() {
        let price = Decimal::from_str("247.33").unwrap();
        assert_eq!(apply_rounding(price, &RoundingRule::None), Decimal::from_str("247.33").unwrap());
    }

    #[test]
    fn test_rounding_nearest_5() {
        assert_eq!(apply_rounding(Decimal::from_str("247.00").unwrap(), &RoundingRule::Nearest5), Decimal::from(245));
        assert_eq!(apply_rounding(Decimal::from_str("248.00").unwrap(), &RoundingRule::Nearest5), Decimal::from(250));
        assert_eq!(apply_rounding(Decimal::from_str("253.00").unwrap(), &RoundingRule::Nearest5), Decimal::from(255));
    }

    #[test]
    fn test_rounding_nearest_10() {
        assert_eq!(apply_rounding(Decimal::from_str("247.00").unwrap(), &RoundingRule::Nearest10), Decimal::from(250));
        assert_eq!(apply_rounding(Decimal::from_str("243.00").unwrap(), &RoundingRule::Nearest10), Decimal::from(240));
        assert_eq!(apply_rounding(Decimal::from_str("246.00").unwrap(), &RoundingRule::Nearest10), Decimal::from(250));
    }
}
