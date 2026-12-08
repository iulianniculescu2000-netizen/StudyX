use std::fs;
use std::path::Path;

use lopdf::{Document, Object};
use serde::{Deserialize, Serialize};

/// Metadata summary returned by `inspect_pdf`.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PdfMetadata {
    pub page_count: u32,
    pub title: Option<String>,
    pub file_bytes: u64,
}

/// Extracted plain text for a single 1-based PDF page.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PdfPageText {
    pub page_num: u32,
    pub text: String,
}

fn decode_pdf_string(obj: &Object) -> Option<String> {
    let bytes = obj.as_str().ok()?;
    let raw = if bytes.starts_with(&[0xFE, 0xFF]) {
        let units: Vec<u16> = bytes[2..]
            .chunks_exact(2)
            .map(|c| u16::from_be_bytes([c[0], c[1]]))
            .collect();
        String::from_utf16_lossy(&units)
    } else {
        String::from_utf8_lossy(bytes).into_owned()
    };
    let trimmed = raw.trim().to_string();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed)
    }
}

fn extract_pdf_title(doc: &Document) -> Option<String> {
    let info_ref = doc.trailer.get(b"Info").ok()?.as_reference().ok()?;
    let info_dict = doc.get_dictionary(info_ref).ok()?;
    let title_obj = info_dict.get(b"Title").ok()?;
    decode_pdf_string(title_obj)
}

/// Inspect a PDF file and return its page count, optional title, and byte size.
pub fn inspect_pdf(path: &Path) -> Result<PdfMetadata, String> {
    let file_bytes = fs::metadata(path)
        .map_err(|e| format!("Failed to read PDF metadata: {e}"))?
        .len();
    let doc = Document::load(path).map_err(|e| format!("Failed to load PDF: {e}"))?;
    let page_count = doc.get_pages().len() as u32;
    let title = extract_pdf_title(&doc);

    Ok(PdfMetadata {
        page_count,
        title,
        file_bytes,
    })
}

/// Extract plain text for a 1-based inclusive page range (clamped to `1..=page_count`).
pub fn extract_pdf_pages(
    path: &Path,
    from_page: Option<u32>,
    to_page: Option<u32>,
) -> Result<Vec<PdfPageText>, String> {
    let doc = Document::load(path).map_err(|e| format!("Failed to load PDF: {e}"))?;
    let page_count = doc.get_pages().len() as u32;
    if page_count == 0 {
        return Ok(Vec::new());
    }

    let start = from_page.unwrap_or(1).clamp(1, page_count);
    let end = to_page.unwrap_or(page_count).clamp(1, page_count);
    if start > end {
        return Ok(Vec::new());
    }

    let mut pages = Vec::with_capacity((end - start + 1) as usize);
    for page_num in start..=end {
        let text = doc.extract_text(&[page_num]).unwrap_or_default();
        pages.push(PdfPageText { page_num, text });
    }
    Ok(pages)
}

#[cfg(test)]
mod tests {
    use super::*;
    use lopdf::content::{Content, Operation};
    use lopdf::{dictionary, Stream};
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    struct TempPdfGuard(PathBuf);

    impl TempPdfGuard {
        fn new(label: &str) -> Self {
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let path = std::env::temp_dir().join(format!(
                "studyx-pdf-{label}-{}-{nanos}.pdf",
                std::process::id()
            ));
            Self(path)
        }
    }

    impl Drop for TempPdfGuard {
        fn drop(&mut self) {
            let _ = fs::remove_file(&self.0);
        }
    }

    fn write_sample_pdf(path: &Path, title: &str, text: &str) {
        let mut doc = Document::with_version("1.5");
        let pages_id = doc.new_object_id();
        let font_id = doc.add_object(dictionary! {
            "Type" => "Font",
            "Subtype" => "Type1",
            "BaseFont" => "Helvetica",
        });
        let resources_id = doc.add_object(dictionary! {
            "Font" => dictionary! {
                "F1" => font_id,
            },
        });
        let content = Content {
            operations: vec![
                Operation::new("BT", vec![]),
                Operation::new("Tf", vec!["F1".into(), 12.into()]),
                Operation::new("Td", vec![72.into(), 720.into()]),
                Operation::new("Tj", vec![Object::string_literal(text)]),
                Operation::new("ET", vec![]),
            ],
        };
        let content_id = doc.add_object(Stream::new(
            dictionary! {},
            content.encode().expect("encode PDF content"),
        ));
        let page_id = doc.add_object(dictionary! {
            "Type" => "Page",
            "Parent" => pages_id,
            "Contents" => content_id,
            "Resources" => resources_id,
            "MediaBox" => vec![0.into(), 0.into(), 612.into(), 792.into()],
        });
        let pages = dictionary! {
            "Type" => "Pages",
            "Kids" => vec![page_id.into()],
            "Count" => 1,
        };
        doc.objects.insert(pages_id, Object::Dictionary(pages));
        let catalog_id = doc.add_object(dictionary! {
            "Type" => "Catalog",
            "Pages" => pages_id,
        });
        let info_id = doc.add_object(dictionary! {
            "Title" => Object::string_literal(title),
        });
        doc.trailer.set("Root", catalog_id);
        doc.trailer.set("Info", info_id);
        doc.save(path).expect("save sample PDF");
    }

    #[test]
    fn inspect_pdf_reads_metadata_and_page_count() {
        let guard = TempPdfGuard::new("inspect");
        write_sample_pdf(&guard.0, "Cardiologie StudyX", "Insuficienta cardiaca");

        let meta = inspect_pdf(&guard.0).expect("inspect_pdf should succeed");
        assert_eq!(meta.page_count, 1);
        assert_eq!(meta.title.as_deref(), Some("Cardiologie StudyX"));
        assert!(meta.file_bytes > 0);
    }

    #[test]
    fn extract_pdf_pages_clamps_range_and_extracts_text() {
        let guard = TempPdfGuard::new("extract");
        write_sample_pdf(&guard.0, "Pneumologie", "Hello StudyX PDF");

        let pages = extract_pdf_pages(&guard.0, Some(0), Some(99))
            .expect("extract_pdf_pages should succeed");
        assert_eq!(pages.len(), 1);
        assert_eq!(pages[0].page_num, 1);
        assert!(
            pages[0].text.contains("Hello StudyX PDF"),
            "unexpected extracted text: {:?}",
            pages[0].text
        );
    }
}
