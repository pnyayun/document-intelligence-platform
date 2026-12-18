import io
import uuid


def upload(client, name="notes.txt", content=b"Alpha paragraph about VPN tunnels.\n\nBeta paragraph about firewalls."):
    return client.post(
        "/api/documents",
        data={"file": (io.BytesIO(content), name)},
        content_type="multipart/form-data",
    )


def test_health(client):
    assert client.get("/api/health").get_json() == {"status": "ok"}


def test_config_lists_supported_types(client):
    body = client.get("/api/config").get_json()
    assert "pdf" in body["supported_extensions"]
    assert body["max_upload_mb"] == 50


def test_upload_creates_document_and_vectors(client, fakes):
    response = upload(client)

    assert response.status_code == 201
    document = response.get_json()
    assert document["filename"] == "notes.txt"
    assert document["chunk_count"] == 2
    assert len(fakes["store"].records) == 2


def test_upload_keeps_non_ascii_filename(client):
    response = upload(client, name="報告.txt")

    assert response.status_code == 201
    assert response.get_json()["filename"] == "報告.txt"


def test_upload_rejects_unsupported_type(client):
    response = upload(client, name="program.exe")

    assert response.status_code == 400
    assert "Supported types" in response.get_json()["error"]


def test_upload_rejects_file_without_text(client, fakes):
    response = upload(client, content=b"   \n  ")

    assert response.status_code == 422
    assert fakes["store"].records == {}


def test_upload_without_file(client):
    response = client.post("/api/documents", data={}, content_type="multipart/form-data")
    assert response.status_code == 400


def test_delete_document_removes_vectors(client, fakes):
    document_id = upload(client).get_json()["id"]

    assert client.delete(f"/api/documents/{document_id}").status_code == 204
    assert fakes["store"].records == {}
    assert client.get("/api/documents").get_json() == []


def test_invalid_document_id_is_404_not_500(client):
    assert client.get("/api/documents/not-a-uuid").status_code == 404
    assert client.delete(f"/api/documents/{uuid.uuid4()}").status_code == 404


def test_ask_returns_answer_with_numbered_sources(client, fakes):
    document_id = upload(client).get_json()["id"]

    response = client.post("/api/queries", json={"question": "What about VPN tunnels?"})

    assert response.status_code == 201
    body = response.get_json()
    assert body["answer"].startswith("Answer")
    assert [s["number"] for s in body["sources"]] == [1, 2]
    assert body["sources"][0]["document_name"] == "notes.txt"
    assert "VPN" in body["sources"][0]["text"]
    assert body["sources"][0]["document_id"] == document_id


def test_ask_scoped_to_one_document(client, fakes):
    upload(client, name="a.txt", content=b"Apples are red.")
    second = upload(client, name="b.txt", content=b"Bananas are yellow.").get_json()["id"]

    body = client.post("/api/queries", json={"question": "colour", "document_id": second}).get_json()

    assert {s["document_name"] for s in body["sources"]} == {"b.txt"}


def test_ask_validation(client):
    assert client.post("/api/queries", json={"question": "  "}).status_code == 400
    assert client.post("/api/queries", data="nope").status_code == 400
    bad_id = client.post("/api/queries", json={"question": "hi", "document_id": "x"})
    assert bad_id.status_code == 400
    missing = client.post("/api/queries", json={"question": "hi", "document_id": str(uuid.uuid4())})
    assert missing.status_code == 404


def test_ask_with_empty_library(client, fakes):
    response = client.post("/api/queries", json={"question": "anything"})

    assert response.status_code == 404
    assert fakes["generator"].calls == []


def test_orphaned_vectors_are_not_cited(client, fakes):
    upload(client)
    orphan = next(iter(fakes["store"].records.values()))
    fakes["store"].records["orphan"] = type(orphan)(
        id="orphan", vector=orphan.vector, payload={**orphan.payload, "document_id": str(uuid.uuid4())}
    )

    body = client.post("/api/queries", json={"question": "VPN tunnels"}).get_json()

    assert all(s["document_name"] == "notes.txt" for s in body["sources"])


def test_history_list_and_delete(client):
    upload(client)
    query_id = client.post("/api/queries", json={"question": "firewalls"}).get_json()["id"]

    history = client.get("/api/queries").get_json()
    assert [q["id"] for q in history] == [query_id]

    assert client.delete(f"/api/queries/{query_id}").status_code == 204
    assert client.get("/api/queries").get_json() == []
