use rusqlite::Connection;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::models::category::{Category, NewCategory, UpdateCategory};

pub fn list_categories(conn: &Connection) -> AppResult<Vec<Category>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, description, created_at FROM categories ORDER BY name"
    )?;

    let categories = stmt
        .query_map([], |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                created_at: row.get(3)?,
            })
        })?
        .filter_map(|r| r.ok())
        .collect();

    Ok(categories)
}

pub fn create_category(conn: &Connection, input: NewCategory) -> AppResult<Category> {
    let id = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT INTO categories (id, name, description) VALUES (?1, ?2, ?3)",
        rusqlite::params![id, input.name, input.description],
    )?;

    conn.query_row(
        "SELECT id, name, description, created_at FROM categories WHERE id = ?1",
        [&id],
        |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                created_at: row.get(3)?,
            })
        },
    )
    .map_err(|e| AppError::DatabaseError(e.to_string()))
}

pub fn update_category(conn: &Connection, input: UpdateCategory) -> AppResult<Category> {
    let existing = conn
        .query_row(
            "SELECT id FROM categories WHERE id = ?1",
            [&input.id],
            |row| row.get::<_, String>(0),
        )
        .map_err(|_| AppError::NotFound(format!("Category '{}' not found", input.id)))?;

    if let Some(ref name) = input.name {
        conn.execute(
            "UPDATE categories SET name = ?1 WHERE id = ?2",
            rusqlite::params![name, existing],
        )?;
    }

    if let Some(ref description) = input.description {
        conn.execute(
            "UPDATE categories SET description = ?1 WHERE id = ?2",
            rusqlite::params![description, existing],
        )?;
    }

    conn.query_row(
        "SELECT id, name, description, created_at FROM categories WHERE id = ?1",
        [&input.id],
        |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                description: row.get(2)?,
                created_at: row.get(3)?,
            })
        },
    )
    .map_err(|e| AppError::DatabaseError(e.to_string()))
}

pub fn delete_category(conn: &Connection, id: &str) -> AppResult<()> {
    let affected = conn.execute("DELETE FROM categories WHERE id = ?1", [id])?;
    if affected == 0 {
        return Err(AppError::NotFound(format!("Category '{}' not found", id)));
    }
    Ok(())
}
