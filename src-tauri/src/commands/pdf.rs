use crate::paths::resolve_readable_file;
use crate::pdf_engine::{extract_pdf_pages, inspect_pdf, PdfMetadata, PdfPageText};

const MAX_PDF_BYTES: u64 = 500 * 1024 * 1024;

#[tauri::command]
pub async fn pdf_inspect_path(file_path: String) -> Result<PdfMetadata, String> {
    let path = resolve_readable_file(&file_path, &["pdf"], MAX_PDF_BYTES)
        .ok_or_else(|| "Invalid or unreadable PDF file path".to_string())?;
    tokio::task::spawn_blocking(move || inspect_pdf(&path))
        .await
        .map_err(|e| format!("PDF inspect task error: {e}"))?
}

#[tauri::command]
pub async fn pdf_extract_pages(
    file_path: String,
    from_page: Option<u32>,
    to_page: Option<u32>,
) -> Result<Vec<PdfPageText>, String> {
    let path = resolve_readable_file(&file_path, &["pdf"], MAX_PDF_BYTES)
        .ok_or_else(|| "Invalid or unreadable PDF file path".to_string())?;
    tokio::task::spawn_blocking(move || extract_pdf_pages(&path, from_page, to_page))
        .await
        .map_err(|e| format!("PDF extract task error: {e}"))?
}
