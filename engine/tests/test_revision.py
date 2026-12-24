import uuid

import httpx

from tests.conftest import give_consent, make_deck, sign_up


def event_id() -> str:
    return str(uuid.uuid4())


async def rate(
    client: httpx.AsyncClient,
    headers: dict[str, str],
    session_id: str,
    card_id: str,
    rating: str,
    client_event_id: str | None = None,
) -> httpx.Response:
    return await client.post(
        f"/v1/revision-sessions/{session_id}/ratings",
        headers=headers,
        json={
            "card_id": card_id,
            "rating": rating,
            "client_event_id": client_event_id or event_id(),
        },
    )


async def test_revision_flow_requeues_again_once_and_resumes(client: httpx.AsyncClient) -> None:
    headers = await sign_up(client, "revise@example.com")
    await give_consent(client, headers)
    deck = await make_deck(client, headers)
    cards = deck["cards"]
    total = len(cards)

    started = await client.post(f"/v1/decks/{deck['id']}/revision-sessions", headers=headers)
    assert started.status_code == 200, started.text
    session = started.json()
    session_id = session["id"]
    assert session["current_card"]["id"] == cards[0]["id"]
    assert session["current_step"] == 1
    assert session["queue_length"] == total

    resumed = await client.post(f"/v1/decks/{deck['id']}/revision-sessions", headers=headers)
    assert resumed.json()["id"] == session_id

    wrong_card = await rate(client, headers, session_id, cards[1]["id"], "known")
    assert wrong_card.status_code == 409
    assert wrong_card.json()["error"]["code"] == "unexpected_card"

    first_event = event_id()
    first = await rate(client, headers, session_id, cards[0]["id"], "again", first_event)
    assert first.status_code == 200, first.text
    assert first.json()["answered_count"] == 1
    assert first.json()["queue_length"] == total + 1

    duplicate = await rate(client, headers, session_id, cards[0]["id"], "again", first_event)
    assert duplicate.status_code == 200
    assert duplicate.json()["answered_count"] == 1
    assert duplicate.json()["current_card"]["id"] == cards[1]["id"]

    state = first.json()
    for card in cards[1:]:
        assert state["current_card"]["id"] == card["id"]
        response = await rate(client, headers, session_id, card["id"], "known")
        assert response.status_code == 200
        state = response.json()

    assert state["status"] == "active"
    assert state["queue_length"] == total + 1
    assert state["answered_count"] == total
    assert state["current_card"]["id"] == cards[0]["id"]
    assert state["current_step"] == total + 1

    finished = await rate(client, headers, session_id, cards[0]["id"], "known")
    assert finished.status_code == 200
    final = finished.json()
    assert final["status"] == "completed"
    assert final["current_card"] is None
    summary = final["summary"]
    assert summary["unique_cards"] == total
    assert summary["total_ratings"] == total + 1
    assert summary["first_pass_known"] == total - 1
    assert summary["first_pass_again"] == 1
    assert summary["cards_needing_revision"] == 0
    assert summary["companion_message"]

    detail = await client.get(f"/v1/decks/{deck['id']}", headers=headers)
    statuses = {card["id"]: card["status"] for card in detail.json()["cards"]}
    assert statuses[cards[0]["id"]] == "known"
    assert all(status == "known" for status in statuses.values())

    after_complete = await rate(client, headers, session_id, cards[0]["id"], "known")
    assert after_complete.status_code == 409
    assert after_complete.json()["error"]["code"] == "session_completed"

    history = await client.get("/v1/history", headers=headers)
    assert history.status_code == 200
    events = history.json()["revision_events"]
    assert len(events) == total + 1
    assert events[0]["deck_title"] == "Cell biology"
    assert sum(1 for item in events if item["rating"] == "again") == 1

    new_session = await client.post(f"/v1/decks/{deck['id']}/revision-sessions", headers=headers)
    assert new_session.status_code == 200
    assert new_session.json()["id"] != session_id
    assert new_session.json()["answered_count"] == 0


async def test_again_on_retry_stays_needs_revision(client: httpx.AsyncClient) -> None:
    headers = await sign_up(client, "again@example.com")
    await give_consent(client, headers)
    deck = await make_deck(client, headers, title="Retry deck")
    cards = deck["cards"]

    session = (await client.post(f"/v1/decks/{deck['id']}/revision-sessions", headers=headers)).json()
    state = session
    for card in cards:
        rating = "again" if card["id"] == cards[0]["id"] else "known"
        state = (await rate(client, headers, session["id"], card["id"], rating)).json()
    assert state["current_card"]["id"] == cards[0]["id"]
    final = (await rate(client, headers, session["id"], cards[0]["id"], "again")).json()
    assert final["status"] == "completed"
    assert final["summary"]["cards_needing_revision"] == 1
    assert final["summary"]["first_pass_again"] == 1

    detail = (await client.get(f"/v1/decks/{deck['id']}", headers=headers)).json()
    first_card = next(card for card in detail["cards"] if card["id"] == cards[0]["id"])
    assert first_card["status"] == "needs_revision"
    assert detail["status_counts"]["needs_revision"] == 1
    assert detail["status_counts"]["known"] == len(cards) - 1

    resumed = await client.get(f"/v1/revision-sessions/{session['id']}", headers=headers)
    assert resumed.json()["status"] == "completed"


async def test_ownership_isolation_flags_and_delete(client: httpx.AsyncClient) -> None:
    owner = await sign_up(client, "owner@example.com")
    await give_consent(client, owner)
    deck = await make_deck(client, owner)
    card_id = deck["cards"][0]["id"]
    session = (await client.post(f"/v1/decks/{deck['id']}/revision-sessions", headers=owner)).json()

    other = await sign_up(client, "other@example.com")
    await give_consent(client, other)
    for method, path in [
        ("GET", f"/v1/decks/{deck['id']}"),
        ("DELETE", f"/v1/decks/{deck['id']}"),
        ("GET", f"/v1/revision-sessions/{session['id']}"),
        ("POST", f"/v1/decks/{deck['id']}/revision-sessions"),
    ]:
        response = await client.request(method, path, headers=other)
        assert response.status_code == 404, (method, path, response.text)
    other_rating = await rate(client, other, session["id"], card_id, "known")
    assert other_rating.status_code == 404
    assert other_rating.json()["error"]["code"] == "session_not_found"
    other_flag = await client.post(f"/v1/cards/{card_id}/flags", headers=other, json={"reason": "answer_wrong"})
    assert other_flag.status_code == 404
    assert other_flag.json()["error"]["code"] == "card_not_found"
    assert (await client.get("/v1/decks", headers=other)).json() == []
    assert (await client.get("/v1/history", headers=other)).json() == {
        "revision_events": [],
        "pomodoro_sessions": [],
    }

    flagged = await client.post(f"/v1/cards/{card_id}/flags", headers=owner, json={"reason": "answer_wrong"})
    assert flagged.status_code == 201
    assert flagged.json()["flagged"] is True
    flagged_again = await client.post(
        f"/v1/cards/{card_id}/flags", headers=owner, json={"reason": "excerpt_unsupported"}
    )
    assert flagged_again.status_code == 201
    assert flagged_again.json()["reason"] == "answer_wrong"
    detail = (await client.get(f"/v1/decks/{deck['id']}", headers=owner)).json()
    assert detail["flagged_count"] == 1
    assert next(card for card in detail["cards"] if card["id"] == card_id)["flagged"] is True

    deleted = await client.delete(f"/v1/decks/{deck['id']}", headers=owner)
    assert deleted.status_code == 204
    assert (await client.get(f"/v1/decks/{deck['id']}", headers=owner)).status_code == 404
    assert (await client.get("/v1/decks", headers=owner)).json() == []
    assert (await client.get("/v1/history", headers=owner)).json() == {
        "revision_events": [],
        "pomodoro_sessions": [],
    }
