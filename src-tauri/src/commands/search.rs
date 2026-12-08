use tauri::State;

use crate::search::{
    get_book_search_status, index_book_pages, search_books, BookPageInput, BookSearchHit,
    BookSearchStatus,
};
use crate::state::AppState;
use crate::vectors::{
    get_vector_status, hybrid_search_books, upsert_book_vectors, HybridSearchHit,
    VectorEntryInput, VectorStatus,
};

#[tauri::command]
pub fn book_search_index_pages(
    state: State<'_, AppState>,
    book_code: String,
    pages: Vec<BookPageInput>,
) -> Result<usize, String> {
    let mut db = state
        .db
        .lock()
        .map_err(|e| format!("DB lock error: {e}"))?;
    index_book_pages(&mut db, &book_code, &pages)
}

#[tauri::command]
pub fn book_search_query(
    state: State<'_, AppState>,
    query: String,
    book_code: Option<String>,
    limit: Option<usize>,
) -> Result<Vec<BookSearchHit>, String> {
    let db = state
        .db
        .lock()
        .map_err(|e| format!("DB lock error: {e}"))?;
    search_books(&db, &query, book_code.as_deref(), limit.unwrap_or(20))
}

#[tauri::command]
pub fn book_search_status(state: State<'_, AppState>) -> Result<BookSearchStatus, String> {
    let db = state
        .db
        .lock()
        .map_err(|e| format!("DB lock error: {e}"))?;
    get_book_search_status(&db)
}

#[tauri::command]
pub fn book_vector_upsert(
    state: State<'_, AppState>,
    book_code: String,
    model: String,
    entries: Vec<VectorEntryInput>,
) -> Result<usize, String> {
    let mut db = state
        .db
        .lock()
        .map_err(|e| format!("DB lock error: {e}"))?;
    upsert_book_vectors(&mut db, &book_code, &model, &entries)
}

#[tauri::command]
pub fn book_hybrid_search(
    state: State<'_, AppState>,
    query: String,
    query_vector: Option<Vec<f32>>,
    book_code: Option<String>,
    model: Option<String>,
    limit: Option<usize>,
) -> Result<Vec<HybridSearchHit>, String> {
    let db = state
        .db
        .lock()
        .map_err(|e| format!("DB lock error: {e}"))?;
    let model_name = model
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("local-256");
    hybrid_search_books(
        &db,
        &query,
        query_vector.as_deref(),
        book_code.as_deref(),
        model_name,
        limit.unwrap_or(20),
    )
}

#[tauri::command]
pub fn book_vector_status(state: State<'_, AppState>) -> Result<VectorStatus, String> {
    let db = state
        .db
        .lock()
        .map_err(|e| format!("DB lock error: {e}"))?;
    get_vector_status(&db)
}
