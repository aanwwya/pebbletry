import httpx

from tests.conftest import SOURCE_TEXT, give_consent, make_deck, sign_up


async def test_account_consent_and_idempotent_material_request(client: httpx.AsyncClient) -> None:
    signup = await client.post("/v1/auth/sign-up", json={"email": "Ana@Example.com", "password": "calm-study-42"})
    assert signup.status_code == 201
    body = signup.json()
    assert body["account"]["email"] == "ana@example.com"
    assert body["account"]["consent"] is None
    headers = {"Authorization": f"Bearer {body['token']}"}

    duplicate = await client.post("/v1/auth/sign-up", json={"email": "ana@example.com", "password": "calm-study-42"})
    assert duplicate.status_code == 409
    assert duplicate.json()["error"]["code"] == "email_taken"

    weak = await client.post("/v1/auth/sign-up", json={"email": "new@example.com", "password": "short"})
    assert weak.status_code == 422
    assert weak.json()["error"]["code"] == "weak_password"

    wrong = await client.post("/v1/auth/sign-in", json={"email": "ana@example.com", "password": "not-the-password"})
    assert wrong.status_code == 401
    assert wrong.json()["error"]["code"] == "invalid_credentials"

    blocked = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "no-consent-yet"},
        data={"pasted_text": SOURCE_TEXT},
    )
    assert blocked.status_code == 403
    assert blocked.json()["error"]["code"] == "consent_required"

    incomplete = await client.post(
        "/v1/consents",
        headers=headers,
        json={"age_18_plus": True, "third_party_processing": False, "data_storage": True},
    )
    assert incomplete.status_code == 422
    assert incomplete.json()["error"]["code"] == "consent_incomplete"

    await give_consent(client, headers)
    me = await client.get("/v1/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["consent"]["policy_version"] == "public-beta-1"
    assert me.json()["activated"] is False

    deck = await make_deck(client, headers, idempotency_key="first-deck")
    assert 10 <= len(deck["cards"]) <= 15
    assert deck["card_count"] == len(deck["cards"])
    assert deck["status_counts"] == {"new": len(deck["cards"]), "known": 0, "needs_revision": 0}
    for card in deck["cards"]:
        assert card["question"].endswith("?")
        assert card["answer"]
        assert card["source_excerpt"] in SOURCE_TEXT
        assert card["status"] == "new"
        assert card["flagged"] is False

    retried = await make_deck(client, headers, idempotency_key="first-deck")
    assert retried["id"] == deck["id"]
    listing = await client.get("/v1/decks", headers=headers)
    assert listing.status_code == 200
    assert len(listing.json()) == 1
    assert listing.json()[0]["id"] == deck["id"]

    me_after = await client.get("/v1/me", headers=headers)
    assert me_after.json()["activated"] is True

    detail = await client.get(f"/v1/decks/{deck['id']}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["title"] == "Cell biology"

    missing = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "missing-material"},
        data={"title": "Empty"},
    )
    assert missing.status_code == 422
    assert missing.json()["error"]["code"] == "material_required"

    short = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "short-material"},
        data={"pasted_text": "Too little to revise."},
    )
    assert short.status_code == 422
    assert short.json()["error"]["code"] == "material_too_short"

    too_long = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "long-material"},
        data={"pasted_text": "word " * 12000},
    )
    assert too_long.status_code == 422
    assert too_long.json()["error"]["code"] == "material_too_long"


async def test_sign_in_and_title_derivation(client: httpx.AsyncClient) -> None:
    headers = await sign_up(client, "returning@example.com")
    await give_consent(client, headers)
    response = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "default-title"},
        data={"pasted_text": SOURCE_TEXT},
    )
    assert response.status_code == 201
    assert response.json()["title"].startswith("Cellular respiration")

    signed_in = await client.post(
        "/v1/auth/sign-in",
        json={"email": "returning@example.com", "password": "calm-study-42"},
    )
    assert signed_in.status_code == 200
    assert signed_in.json()["account"]["activated"] is True


async def test_insufficient_material_returns_clear_error(client: httpx.AsyncClient) -> None:
    headers = await sign_up(client, "sparse@example.com")
    await give_consent(client, headers)
    sparse = (
        "Photosynthesis is the process by which green plants convert light energy into glucose. "
        "Chlorophyll is the green pigment that absorbs light energy for this process. "
        "This short passage repeats itself without adding enough distinct ideas to make a full deck. "
    )
    response = await client.post(
        "/v1/material-requests",
        headers={**headers, "Idempotency-Key": "sparse-deck"},
        data={"pasted_text": sparse * 3},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "insufficient_grounded_cards"
