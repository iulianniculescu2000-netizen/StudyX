use std::fs::{self, File};
use std::io::Read;
use std::path::Path;
use quick_xml::events::Event;
use quick_xml::Reader;
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;
use zip::ZipArchive;

use crate::paths::resolve_readable_file;

const MAX_DOCX_BYTES: u64 = 100 * 1024 * 1024;
const MAX_PDF_BYTES: u64 = 500 * 1024 * 1024;
const MAX_IMAGE_BYTES: u64 = 100 * 1024 * 1024;

fn extract_docx_text(path: &Path) -> Option<String> {
    let file = File::open(path).ok()?;
    let mut archive = ZipArchive::new(file).ok()?;
    let mut doc_xml = archive.by_name("word/document.xml").ok()?;
    let mut xml_content = String::new();
    doc_xml.read_to_string(&mut xml_content).ok()?;

    let mut reader = Reader::from_str(&xml_content);
    reader.config_mut().trim_text(false);

    let mut out = String::new();
    let mut in_text = false;
    let mut buf = Vec::new();

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) => {
                let name = e.local_name();
                if name.as_ref() == b"t" {
                    in_text = true;
                }
            }
            Ok(Event::Empty(e)) => {
                let name = e.local_name();
                if name.as_ref() == b"br" || name.as_ref() == b"cr" {
                    out.push('\n');
                } else if name.as_ref() == b"tab" {
                    out.push('\t');
                }
            }
            Ok(Event::End(e)) => {
                let name = e.local_name();
                if name.as_ref() == b"t" {
                    in_text = false;
                } else if name.as_ref() == b"p" {
                    out.push('\n');
                }
            }
            Ok(Event::Text(e)) => {
                if in_text {
                    if let Ok(txt) = e.unescape() {
                        out.push_str(&txt);
                    }
                }
            }
            Ok(Event::Eof) => break,
            Err(_) => return None,
            _ => {}
        }
        buf.clear();
    }

    Some(out.trim().to_string())
}

#[tauri::command]
pub async fn open_docx_file(app: AppHandle) -> Result<Option<String>, String> {
    let picked = tokio::task::spawn_blocking(move || {
        app.dialog()
            .file()
            .add_filter("Word Documents", &["docx"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(fp) = picked else {
        return Ok(None);
    };
    let Ok(path) = fp.into_path() else {
        return Ok(None);
    };

    tokio::task::spawn_blocking(move || Ok(extract_docx_text(&path)))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn read_docx_path(file_path: String) -> Result<Option<String>, String> {
    let Some(safe_path) = resolve_readable_file(&file_path, &["docx"], MAX_DOCX_BYTES) else {
        return Ok(None);
    };
    tokio::task::spawn_blocking(move || Ok(extract_docx_text(&safe_path)))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn open_pdf_file(app: AppHandle) -> Result<Option<Vec<u8>>, String> {
    let picked = tokio::task::spawn_blocking(move || {
        app.dialog()
            .file()
            .add_filter("PDF Files", &["pdf"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(fp) = picked else {
        return Ok(None);
    };
    let Ok(path) = fp.into_path() else {
        return Ok(None);
    };

    tokio::task::spawn_blocking(move || {
        let Ok(meta) = fs::metadata(&path) else {
            return Ok(None);
        };
        if !meta.is_file() || meta.len() > MAX_PDF_BYTES {
            return Ok(None);
        }
        Ok(fs::read(&path).ok())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn read_pdf_path(file_path: String) -> Result<Option<Vec<u8>>, String> {
    let Some(safe_path) = resolve_readable_file(&file_path, &["pdf"], MAX_PDF_BYTES) else {
        return Ok(None);
    };
    tokio::task::spawn_blocking(move || Ok(fs::read(&safe_path).ok()))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn read_pdf_buffer(buffer: Vec<u8>) -> Result<Option<String>, String> {
    let _ = buffer;
    // PDF text extraction from raw buffers is handled in the frontend via pdfjs-dist.
    Ok(None)
}

#[tauri::command]
pub async fn read_ocr_path(file_path: String) -> Result<Option<String>, String> {
    let _safe_path = resolve_readable_file(
        &file_path,
        &["jpg", "jpeg", "png", "gif", "webp", "bmp"],
        MAX_IMAGE_BYTES,
    );
    // OCR runs in the frontend via tesseract.js.
    Ok(None)
}

#[cfg(test)]
mod tests {
    use super::extract_docx_text;
    use std::fs;
    use std::io::{Cursor, Write};
    use zip::write::SimpleFileOptions;
    use zip::ZipWriter;

    #[test]
    fn extract_docx_text_reads_paragraphs_from_zip() {
        let xml = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:r><w:t>First </w:t></w:r>
      <w:r><w:t>paragraph &amp; text</w:t></w:r>
    </w:p>
    <w:p>
      <w:r><w:t>Second</w:t><w:br/><w:t>line</w:t><w:tab/><w:t>tabbed</w:t></w:r>
    </w:p>
  </w:body>
</w:document>"#;

        let mut cursor = Cursor::new(Vec::new());
        {
            let mut writer = ZipWriter::new(&mut cursor);
            writer
                .start_file("word/document.xml", SimpleFileOptions::default())
                .expect("start_file should succeed");
            writer
                .write_all(xml.as_bytes())
                .expect("write_all should succeed");
            writer.finish().expect("finish should succeed");
        }

        let tmp_path = std::env::temp_dir().join(format!(
            "studyx_docx_test_{}.docx",
            std::process::id()
        ));
        fs::write(&tmp_path, cursor.into_inner()).expect("write temp docx");

        let extracted = extract_docx_text(&tmp_path);
        let _ = fs::remove_file(&tmp_path);

        assert_eq!(
            extracted.as_deref(),
            Some("First paragraph & text\nSecond\nline\ttabbed")
        );
    }
}
