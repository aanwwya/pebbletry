import os
from pathlib import Path

os.environ["PEBBLE_ENV"] = "test"
os.environ["PEBBLE_DATABASE_URL"] = "sqlite+aiosqlite:///./.data/test.db"
os.environ["PEBBLE_DATA_DIR"] = "./.data/test"
os.environ["PEBBLE_AUTH_MODE"] = "local"
os.environ["PEBBLE_STORAGE_MODE"] = "local"
os.environ["PEBBLE_LLM_MODE"] = "local"

import httpx  # noqa: E402
import pytest_asyncio  # noqa: E402
from app.db.session import SessionLocal, drop_db, init_db  # noqa: E402
from app.main import app  # noqa: E402

SOURCE_TEXT = "\n".join(
    [
        "Cellular respiration is the set of metabolic reactions that convert nutrients into adenosine triphosphate.",
        "Mitochondria are membrane-bound organelles that generate most of the cell's supply of adenosine triphosphate.",
        "Glycolysis is the first stage of cellular respiration and takes place in the cytoplasm of the cell.",
        "The citric acid cycle is a series of chemical reactions that release stored energy through the oxidation of acetyl groups.",
        "Oxidative phosphorylation is the process in which cells use enzymes to oxidize nutrients and release chemical energy.",
        "Adenosine triphosphate is the principal energy carrier for most cellular processes and is often abbreviated as ATP.",
        "Enzymes are proteins that act as biological catalysts by lowering the activation energy of chemical reactions.",
        "Diffusion is the passive movement of molecules from a region of higher concentration to a region of lower concentration.",
        "Osmosis is the movement of water across a semipermeable membrane toward a region of higher solute concentration.",
        "The cell membrane is a selectively permeable barrier that controls which substances enter and leave the cell.",
        "Photosynthesis is the process by which green plants convert light energy into chemical energy stored in glucose.",
        "Chlorophyll is the green pigment in plants that absorbs light energy used to carry out photosynthesis.",
        "Homeostasis is the tendency of an organism to maintain a stable internal environment despite outside changes.",
    ]
)


@pytest_asyncio.fixture(autouse=True)
async def reset_database():
    Path("./.data/test").mkdir(parents=True, exist_ok=True)
    await drop_db()
    await init_db()
    yield
    await drop_db()


@pytest_asyncio.fixture
async def client():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://pebble.test") as http:
        yield http


@pytest_asyncio.fixture
async def db_session():
    async with SessionLocal() as session:
        yield session


async def sign_up(client: httpx.AsyncClient, email: str = "learner@example.com") -> dict[str, str]:
    response = await client.post("/v1/auth/sign-up", json={"email": email, "password": "calm-study-42"})
    assert response.status_code == 201, response.text
    token = response.json()["token"]
    return {"Authorization": f"Bearer {token}"}


async def give_consent(client: httpx.AsyncClient, headers: dict[str, str]) -> None:
    response = await client.post(
        "/v1/consents",
        headers=headers,
        json={"age_18_plus": True, "third_party_processing": True, "data_storage": True},
    )
    assert response.status_code == 200, response.text


async def make_deck(
    client: httpx.AsyncClient,
    headers: dict[str, str],
    text: str = SOURCE_TEXT,
    title: str = "Cell biology",
    idempotency_key: str | None = None,
) -> dict:
    response = await client.post(
        "/v1/material-requests",
        headers={**headers, **({"Idempotency-Key": idempotency_key} if idempotency_key else {})},
        data={"pasted_text": text, "title": title},
    )
    assert response.status_code == 201, response.text
    return response.json()


def make_pdf_bytes(text: str, pages: int = 1) -> bytes:
    def escape(value: str) -> str:
        return value.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    objects: list[bytes] = []
    page_ids: list[int] = []
    font_id = 3 + pages * 2
    for index in range(pages):
        page_id = 3 + index * 2
        content_id = page_id + 1
        page_ids.append(page_id)
        content = f"BT /F1 10 Tf 40 760 Td ({escape(text)}) Tj ET".encode()
        objects.append(
            f"{page_id} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {content_id} 0 R >>\nendobj\n".encode()
        )
        objects.append(
            f"{content_id} 0 obj\n<< /Length {len(content)} >>\nstream\n".encode() + content + b"\nendstream\nendobj\n"
        )
    objects.insert(0, b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
    kids = " ".join(f"{page_id} 0 R" for page_id in page_ids)
    objects.insert(1, f"2 0 obj\n<< /Type /Pages /Kids [{kids}] /Count {pages} >>\nendobj\n".encode())
    objects.append(
        f"{font_id} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n".encode()
    )
    output = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(output))
        output.extend(obj)
    xref_offset = len(output)
    output.extend(f"xref\n0 {len(objects) + 1}\n".encode())
    output.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        output.extend(f"{offset:010d} 00000 n \n".encode())
    output.extend(f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n".encode())
    return bytes(output)
