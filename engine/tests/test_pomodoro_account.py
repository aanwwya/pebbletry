import httpx

from tests.conftest import give_consent, sign_up


async def test_pomodoro_history_timezone_and_account_deletion(client: httpx.AsyncClient) -> None:
    headers = await sign_up(client, "focus@example.com")
    await give_consent(client, headers)

    payload = {
        "client_session_id": "pomodoro-one-0001",
        "started_at": "2026-01-01T10:00:00Z",
        "completed_at": "2026-01-01T10:30:00Z",
        "focus_seconds": 1500,
        "break_seconds": 300,
    }
    saved = await client.post("/v1/pomodoro-sessions", headers=headers, json=payload)
    assert saved.status_code == 201, saved.text
    assert saved.json()["focus_seconds"] == 1500
    duplicate = await client.post("/v1/pomodoro-sessions", headers=headers, json=payload)
    assert duplicate.status_code == 201
    assert duplicate.json()["id"] == saved.json()["id"]

    incomplete = await client.post(
        "/v1/pomodoro-sessions",
        headers=headers,
        json={
            **payload,
            "client_session_id": "pomodoro-short-0001",
            "completed_at": "2026-01-01T10:29:59Z",
        },
    )
    assert incomplete.status_code == 422
    assert incomplete.json()["error"]["code"] == "pomodoro_incomplete"

    wrong_duration = await client.post(
        "/v1/pomodoro-sessions",
        headers=headers,
        json={**payload, "client_session_id": "pomodoro-other-0001", "focus_seconds": 900},
    )
    assert wrong_duration.status_code == 422

    history = (await client.get("/v1/history", headers=headers)).json()
    assert len(history["pomodoro_sessions"]) == 1
    assert history["revision_events"] == []

    tz_update = await client.patch("/v1/me", headers=headers, json={"timezone": "Asia/Kolkata"})
    assert tz_update.status_code == 200
    assert tz_update.json()["timezone"] == "Asia/Kolkata"
    bad_tz = await client.patch("/v1/me", headers=headers, json={"timezone": "Mars/Olympus"})
    assert bad_tz.status_code == 422

    other = await sign_up(client, "other-focus@example.com")
    assert (await client.get("/v1/history", headers=other)).json()["pomodoro_sessions"] == []

    deleted = await client.delete("/v1/account", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True
    assert (await client.get("/v1/me", headers=headers)).status_code == 401
    signed_in = await client.post("/v1/auth/sign-in", json={"email": "focus@example.com", "password": "calm-study-42"})
    assert signed_in.status_code == 401
    recreated = await client.post("/v1/auth/sign-up", json={"email": "focus@example.com", "password": "calm-study-42"})
    assert recreated.status_code == 201
    assert recreated.json()["account"]["consent"] is None
