import uuid


def test_health_and_config(api):
    assert api.get("/api/health").get_json() == {"status": "ok"}
    config = api.get("/api/config").get_json()
    assert "pdf" in config["supported_extensions"]
    assert config["google_client_id"] == "test-client-id"


# Documents


def test_upload_creates_document_and_vectors(alice, fakes):
    response = alice.upload()

    assert response.status_code == 201
    document = response.get_json()
    assert document["filename"] == "notes.txt"
    assert document["chunk_count"] == 2
    assert document["size_bytes"] > 0
    assert len(fakes["store"].records) == 2


def test_upload_keeps_non_ascii_filename(alice):
    assert alice.upload(name="報告.txt").get_json()["filename"] == "報告.txt"


def test_upload_rejects_bad_files(alice, fakes):
    assert alice.upload(name="program.exe").status_code == 400
    assert alice.upload(content=b"   \n  ").status_code == 422
    assert fakes["store"].records == {}


def test_documents_are_private_to_their_owner(alice, bob):
    document_id = alice.upload().get_json()["id"]

    assert bob.get("/api/documents").get_json() == []
    assert bob.get(f"/api/documents/{document_id}").status_code == 404
    assert bob.delete(f"/api/documents/{document_id}").status_code == 404
    assert alice.get(f"/api/documents/{document_id}").status_code == 200


def test_reader_view_returns_passages_in_order(alice):
    document_id = alice.upload().get_json()["id"]
    chunks = alice.get(f"/api/documents/{document_id}").get_json()["chunks"]
    assert [c["text"] for c in chunks] == ["Alpha paragraph about VPN tunnels.", "Beta paragraph about firewalls."]


def test_delete_document_removes_vectors(alice, fakes):
    document_id = alice.upload().get_json()["id"]
    assert alice.delete(f"/api/documents/{document_id}").status_code == 204
    assert fakes["store"].records == {}


def test_search_documents_by_name(alice):
    alice.upload(name="budget-2026.txt")
    alice.upload(name="handbook.txt")
    names = [d["filename"] for d in alice.get("/api/documents?q=budget").get_json()]
    assert names == ["budget-2026.txt"]


# Collections


def test_collections_group_documents(alice, bob):
    collection = alice.post("/api/collections", json={"name": "Policies"}).get_json()
    inside = alice.upload(name="leave.txt", collection_id=collection["id"]).get_json()
    outside = alice.upload(name="menu.txt").get_json()

    assert inside["collection_id"] == collection["id"]
    in_collection = alice.get(f"/api/documents?collection={collection['id']}").get_json()
    assert [d["id"] for d in in_collection] == [inside["id"]]
    unfiled = alice.get("/api/documents?collection=none").get_json()
    assert [d["id"] for d in unfiled] == [outside["id"]]

    moved = alice.patch(f"/api/documents/{outside['id']}", json={"collection_id": collection["id"]})
    assert moved.get_json()["collection_id"] == collection["id"]
    assert alice.get("/api/collections").get_json()[0]["document_count"] == 2

    assert alice.post("/api/collections", json={"name": "policies"}).status_code == 409
    assert bob.upload(collection_id=collection["id"]).status_code == 404


def test_deleting_collection_keeps_documents(alice):
    collection = alice.post("/api/collections", json={"name": "Temp"}).get_json()
    document = alice.upload(collection_id=collection["id"]).get_json()

    assert alice.delete(f"/api/collections/{collection['id']}").status_code == 204
    assert alice.get(f"/api/documents/{document['id']}").get_json()["collection_id"] is None


# Chat


def test_answer_streams_sources_then_tokens_then_done(alice, fakes):
    alice.upload()
    chat = alice.new_chat()

    response, events = alice.ask(chat["id"], "What about VPN tunnels?")

    assert response.mimetype == "text/event-stream"
    assert [e["type"] for e in events] == ["sources", "token", "token", "done"]
    sources = events[0]["sources"]
    assert sources[0]["number"] == 1 and "VPN" in sources[0]["text"]
    assert sources[0]["document_name"] == "notes.txt"
    done = events[-1]
    assert done["message"]["content"] == "Answer based on the passages [1]."
    assert done["conversation"]["title"] == "What about VPN tunnels?"


def test_conversation_keeps_history_for_follow_ups(alice, fakes):
    alice.upload()
    chat = alice.new_chat()
    alice.ask(chat["id"], "Tell me about firewalls")
    alice.ask(chat["id"], "And the other one?")

    follow_up = fakes["generator"].calls[-1]
    assert [turn["role"] for turn in follow_up["history"]] == ["user", "assistant"]
    assert follow_up["history"][0]["content"] == "Tell me about firewalls"

    messages = alice.get(f"/api/conversations/{chat['id']}").get_json()["messages"]
    assert [m["role"] for m in messages] == ["user", "assistant", "user", "assistant"]


def test_answer_streams_after_request_session_is_closed(alice, fakes):
    # A real server closes the request's database session when the view returns,
    # before the streamed body runs. The test client keeps it open, so close it here.
    from app.extensions import db
    from app.models import Conversation

    alice.upload()
    first = alice.new_chat()
    alice.ask(first["id"], "What about VPN tunnels?")  # gives the follow-up some history

    reply = fakes["services"].chat.ask(db.session.get(Conversation, uuid.UUID(first["id"])), "And firewalls?")
    db.session.remove()
    events = list(reply.events())

    assert [e["type"] for e in events] == ["sources", "token", "token", "done"]
    assert len(fakes["generator"].calls[-1]["history"]) == 2


def test_chat_scoped_to_document_or_collection(alice):
    alice.upload(name="a.txt", content=b"Apples are red.")
    second = alice.upload(name="b.txt", content=b"Bananas are yellow.").get_json()
    collection = alice.post("/api/collections", json={"name": "Fruit"}).get_json()
    third = alice.upload(name="c.txt", content=b"Cherries are dark.", collection_id=collection["id"]).get_json()

    _, events = alice.ask(alice.new_chat(document_id=second["id"])["id"], "colour")
    assert {s["document_name"] for s in events[0]["sources"]} == {"b.txt"}

    _, events = alice.ask(alice.new_chat(collection_id=collection["id"])["id"], "colour")
    assert {s["document_id"] for s in events[0]["sources"]} == {third["id"]}


def test_chat_only_searches_own_documents(alice, bob):
    alice.upload()
    bob.upload(name="bob.txt", content=b"Bob notes about VPN tunnels.")

    _, events = bob.ask(bob.new_chat()["id"], "VPN tunnels")

    assert {s["document_name"] for s in events[0]["sources"]} == {"bob.txt"}


def test_chats_are_private(alice, bob):
    alice.upload()
    chat = alice.new_chat()
    assert bob.get(f"/api/conversations/{chat['id']}").status_code == 404
    response, _ = bob.ask(chat["id"], "hello")
    assert response.status_code == 404


def test_ask_validation(alice, fakes):
    chat = alice.new_chat()
    assert alice.ask(chat["id"], "anything")[0].status_code == 404  # empty library
    alice.upload()
    assert alice.ask(chat["id"], "   ")[0].status_code == 400
    assert alice.post("/api/conversations", json={"document_id": "x"}).status_code == 400
    assert alice.post("/api/conversations", json={"document_id": str(uuid.uuid4())}).status_code == 404
    assert fakes["generator"].calls == []


def test_orphaned_vectors_are_not_cited(alice, fakes):
    alice.upload()
    original = next(iter(fakes["store"].records.values()))
    orphan_doc = str(uuid.uuid4())
    fakes["store"].records["orphan"] = type(original)(
        id="orphan", vector=original.vector, payload={**original.payload, "document_id": orphan_doc}
    )

    _, events = alice.ask(alice.new_chat()["id"], "VPN tunnels")

    assert all(s["document_name"] == "notes.txt" for s in events[0]["sources"])


def test_rename_and_delete_chat(alice):
    chat = alice.new_chat()
    assert alice.patch(f"/api/conversations/{chat['id']}", json={"title": "Budget"}).get_json()["title"] == "Budget"
    assert [c["title"] for c in alice.get("/api/conversations").get_json()] == ["Budget"]
    assert alice.delete(f"/api/conversations/{chat['id']}").status_code == 204
    assert alice.get("/api/conversations").get_json() == []


def test_rate_answer(alice):
    alice.upload()
    chat = alice.new_chat()
    _, events = alice.ask(chat["id"], "firewalls")
    message_id = events[-1]["message"]["id"]
    url = f"/api/conversations/{chat['id']}/messages/{message_id}/feedback"

    assert alice.put(url, json={"value": 1}).get_json()["feedback"] == 1
    assert alice.put(url, json={"value": 5}).status_code == 400


# Dashboards


def test_personal_dashboard_tracks_activity(alice):
    alice.upload()
    chat = alice.new_chat()
    _, events = alice.ask(chat["id"], "VPN tunnels")
    message_id = events[-1]["message"]["id"]
    alice.put(f"/api/conversations/{chat['id']}/messages/{message_id}/feedback", json={"value": 1})

    dashboard = alice.get("/api/dashboard").get_json()

    totals = dashboard["totals"]
    assert totals["documents"] == 1 and totals["conversations"] == 1 and totals["questions_30d"] == 1
    assert totals["helpful_rate"] == 1.0
    assert len(dashboard["daily"]["days"]) == 30
    assert dashboard["daily"]["questions"][-1] == 1
    assert dashboard["daily"]["uploads"][-1] == 1
    assert dashboard["top_documents"][0]["filename"] == "notes.txt"
    types = [event["type"] for event in dashboard["recent_activity"]]
    assert {"account_created", "document_uploaded", "question_asked", "answer_rated"} <= set(types)


def test_admin_overview(alice, bob):
    bob.upload()
    _, _ = bob.ask(bob.new_chat()["id"], "firewalls")

    overview = alice.get("/api/admin/overview").get_json()

    assert overview["totals"]["users"] == 2
    assert overview["totals"]["questions_30d"] == 1
    rows = {row["email"]: row for row in overview["users"]}
    assert rows["bob@example.com"]["documents"] == 1
    assert rows["bob@example.com"]["questions"] == 1
    assert overview["daily"]["active_users"][-1] == 2
