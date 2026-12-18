def test_first_account_is_admin_and_signed_in(alice):
    me = alice.get("/api/auth/me").get_json()
    assert me["email"] == "alice@example.com"
    assert me["role"] == "admin"


def test_later_accounts_are_users(bob):
    assert bob.get("/api/auth/me").get_json()["role"] == "user"


def test_session_cookie_is_http_only(api):
    response = api.register("carol@example.com")
    session_cookie = next(h for h in response.headers.getlist("Set-Cookie") if h.startswith("folio_session="))
    assert "HttpOnly" in session_cookie


def test_register_validation(api):
    assert api.register("not-an-email").status_code == 400
    assert api.register("a@example.com", password="short").status_code == 400
    assert api.register("a@example.com", name=" ").status_code == 400


def test_duplicate_email_is_rejected(alice, api):
    response = api.register("ALICE@example.com")
    assert response.status_code == 409


def test_login_and_logout(alice, api):
    assert api.post("/api/auth/login", json={"email": "alice@example.com", "password": "wrong"}).status_code == 401
    assert api.post("/api/auth/login", json={"email": "Alice@Example.com", "password": "correct horse"}).status_code == 200
    assert api.get("/api/auth/me").status_code == 200

    assert api.post("/api/auth/logout").status_code == 204
    assert api.get("/api/auth/me").status_code == 401


def test_protected_routes_need_sign_in(api):
    assert api.get("/api/documents").status_code == 401
    assert api.get("/api/dashboard").status_code == 401


def test_changes_without_csrf_header_are_rejected(alice):
    response = alice.client.post("/api/collections", json={"name": "Contracts"})
    assert response.status_code == 403


def test_google_sign_in_creates_then_links_accounts(alice, api):
    created = api.post("/api/auth/google", json={"credential": "valid:dana@example.com"})
    assert created.status_code == 200
    assert created.get_json()["has_google"] is True

    linked = api.post("/api/auth/google", json={"credential": "valid:alice@example.com"})
    assert linked.get_json()["id"] == alice.get("/api/auth/me").get_json()["id"]

    assert api.post("/api/auth/google", json={"credential": "forged"}).status_code == 401


def test_profile_and_password_change(bob):
    assert bob.patch("/api/auth/me", json={"name": "Robert"}).get_json()["name"] == "Robert"
    wrong = bob.post("/api/auth/password", json={"current_password": "nope", "new_password": "new password"})
    assert wrong.status_code == 401
    ok = bob.post("/api/auth/password", json={"current_password": "correct horse", "new_password": "new password"})
    assert ok.status_code == 204


def test_admin_can_deactivate_user_and_it_takes_effect_immediately(alice, bob):
    bob_id = bob.get("/api/auth/me").get_json()["id"]

    assert bob.get("/api/admin/overview").status_code == 403
    assert alice.patch(f"/api/admin/users/{bob_id}", json={"is_active": False}).status_code == 200

    assert bob.get("/api/documents").status_code == 401
    login = bob.post("/api/auth/login", json={"email": "bob@example.com", "password": "correct horse"})
    assert login.status_code == 403


def test_admin_cannot_change_own_role(alice):
    alice_id = alice.get("/api/auth/me").get_json()["id"]
    assert alice.patch(f"/api/admin/users/{alice_id}", json={"role": "user"}).status_code == 400
