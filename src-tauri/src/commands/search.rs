use tauri::State;

use crate::search::{
    get_book_search_status, index_book_pages, search_books, BookPageInput, BookSearchHit,
    BookSearchStatus,
};
use crate::state::AppState;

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
