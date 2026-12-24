import httpx

from tests.conftest import SOURCE_TEXT, give_consent, make_pdf_bytes, sign_up


async def test_text_pdf_generates_deck(client: httpx.AsyncClient) -> None:
    headers = await sign_up(client, "pdf@example.com")
    await give_consent(client, headers)
    pdf = make_pdf_bytes(SOURCE_TEXT)
    response = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "pdf-one"},
        data={"title": "From a PDF"},
        files={"file": ("biology.pdf", pdf, "application/pdf")},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert 10 <= len(body["cards"]) <= 15
    for card in body["cards"]:
        assert " ".join(card["source_excerpt"].split()) in " ".join(SOURCE_TEXT.split())


async def test_pdf_validation_errors(client: httpx.AsyncClient) -> None:
    headers = await sign_up(client, "pdf-errors@example.com")
    await give_consent(client, headers)

    not_pdf = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "txt-file"},
        data={"title": "Text file"},
        files={"file": ("notes.txt", b"plain text", "text/plain")},
    )
    assert not_pdf.status_code == 415
    assert not_pdf.json()["error"]["code"] == "document_unsupported"

    image = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "image-file"},
        data={"title": "Image"},
        files={"file": ("page.pdf", b"\x89PNG\r\n", "image/png")},
    )
    assert image.status_code == 415
    assert image.json()["error"]["code"] == "document_unsupported"

    corrupt = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "bad-pdf"},
        data={"title": "Corrupt"},
        files={"file": ("broken.pdf", b"not really a pdf", "application/pdf")},
    )
    assert corrupt.status_code == 415
    assert corrupt.json()["error"]["code"] == "document_unsupported"

    scanned = make_pdf_bytes("")
    scanned_response = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "scanned-pdf"},
        data={"title": "Scanned"},
        files={"file": ("scan.pdf", scanned, "application/pdf")},
    )
    assert scanned_response.status_code == 422
    assert scanned_response.json()["error"]["code"] == "document_scanned"

    many_pages = make_pdf_bytes("", pages=41)
    pages_response = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "long-pdf"},
        data={"title": "Long"},
        files={"file": ("long.pdf", many_pages, "application/pdf")},
    )
    assert pages_response.status_code == 422
    assert pages_response.json()["error"]["code"] == "document_too_many_pages"


async def test_pasted_text_and_pdf_can_be_combined(client: httpx.AsyncClient) -> None:
    headers = await sign_up(client, "combined@example.com")
    await give_consent(client, headers)
    extra = (
        "\n\nEcosystems are communities of living organisms interacting with their physical environment."
        "\nBiodiversity is the variety of life in a particular habitat or ecosystem."
    )
    response = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "combined-one"},
        data={"pasted_text": extra, "title": "Combined material"},
        files={"file": ("biology.pdf", make_pdf_bytes(SOURCE_TEXT), "application/pdf")},
    )
    assert response.status_code == 201, response.text
    excerpts = [card["source_excerpt"] for card in response.json()["cards"]]
    assert any("Ecosystems are communities" in excerpt for excerpt in excerpts) or any(
        "Biodiversity is the variety" in excerpt for excerpt in excerpts
    )
