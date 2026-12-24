from io import BytesIO

from pypdf import PdfReader
from pypdf.errors import FileNotDecryptedError, PdfReadError

from app.core.config import settings
from app.core.errors import EngineError


def extract_pdf_text(data: bytes) -> str:
    if not data.startswith(b"%PDF-"):
        raise EngineError(
            "document_unsupported",
            "Only text-based PDFs are supported in the Public Beta.",
            415,
        )
    try:
        reader = PdfReader(BytesIO(data))
    except (PdfReadError, ValueError) as exc:
        raise EngineError("document_unsupported", "That PDF could not be read. Try another PDF.", 422) from exc

    if reader.is_encrypted:
        raise EngineError(
            "document_encrypted",
            "This PDF is password protected. Add a PDF without a password.",
            422,
        )
    try:
        page_count = len(reader.pages)
    except (PdfReadError, FileNotDecryptedError) as exc:
        raise EngineError("document_unsupported", "That PDF could not be read. Try another PDF.", 422) from exc
    if page_count > settings.max_pdf_pages:
        raise EngineError(
            "document_too_many_pages",
            "This PDF has more than 40 pages.",
            422,
        )
    if page_count == 0:
        raise EngineError("document_unsupported", "That PDF has no pages. Try another PDF.", 422)

    parts: list[str] = []
    for page in reader.pages:
        try:
            text = page.extract_text() or ""
        except Exception:
            text = ""
        text = text.replace("\r\n", "\n").replace("\r", "\n").strip()
        if text:
            parts.append(text)
    extracted = "\n\n".join(parts).strip()
    if len(extracted) < settings.min_source_chars:
        raise EngineError(
            "document_scanned",
            "This PDF has no selectable text. Scanned PDFs and images are not supported yet.",
            422,
        )
    return extracted
