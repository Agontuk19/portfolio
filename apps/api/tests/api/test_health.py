from fastapi.testclient import TestClient


def test_ready_when_database_is_reachable(client: TestClient) -> None:
    response = client.get("/health/ready")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_not_ready_when_database_is_unreachable(client_without_database: TestClient) -> None:
    response = client_without_database.get("/health/ready")

    assert response.status_code == 503
    assert response.headers["content-type"] == "application/problem+json"
    assert response.json()["code"] == "unavailable"


def test_live_does_not_depend_on_the_database(client_without_database: TestClient) -> None:
    assert client_without_database.get("/health/live").status_code == 200
