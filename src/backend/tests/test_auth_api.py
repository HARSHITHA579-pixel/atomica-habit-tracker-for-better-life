import os
import tempfile

import pytest
from fastapi.testclient import TestClient

_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_db.name}"
os.environ["ALLOWED_ORIGINS"] = "https://atomica.vercel.app"
os.environ["COOKIE_SECURE"] = "true"
os.environ["COOKIE_SAMESITE"] = "lax"

from app.main import app  # noqa: E402


@pytest.fixture
def client():
    with TestClient(app, base_url="https://testserver") as test_client:
        yield test_client


def test_health_and_auth_session(client):
    health = client.get("/v1/health")
    assert health.status_code == 200
    assert health.json()["data"]["status"] == "ok"

    signup = client.post(
        "/v1/auth/signup",
        json={
            "firstName": "Test",
            "fullName": "Test User",
            "email": "test@example.com",
            "password": "correct horse battery",
            "timezone": "UTC",
        },
    )
    assert signup.status_code == 201
    assert "atomica_session" in signup.headers["set-cookie"]
    cookie = signup.headers["set-cookie"]
    assert "HttpOnly" in cookie
    assert "Secure" in cookie
    assert "SameSite=lax" in cookie

    session = client.get("/v1/auth/session")
    assert session.status_code == 200
    assert session.json()["data"]["authenticated"] is True

    signout = client.post(
        "/v1/auth/signout",
        headers={"Origin": "https://atomica.vercel.app"},
    )
    assert signout.status_code == 200
    assert signout.json()["data"]["signedOut"] is True

    session = client.get("/v1/auth/session")
    assert session.status_code == 200
    assert session.json()["data"] is None

    signin = client.post(
        "/v1/auth/signin",
        json={
            "email": "test@example.com",
            "password": "correct horse battery",
        },
    )
    assert signin.status_code == 200
    assert "atomica_session" in signin.headers["set-cookie"]

    session = client.get("/v1/auth/session")
    assert session.status_code == 200
    assert session.json()["data"]["authenticated"] is True

    signout = client.post(
        "/v1/auth/signout",
        headers={"Origin": "https://atomica.vercel.app"},
    )
    assert signout.status_code == 200
    assert signout.json()["data"]["signedOut"] is True

    session = client.get("/v1/auth/session")
    assert session.status_code == 200
    assert session.json()["data"] is None


def test_cors_allows_configured_credentialed_origin(client):
    response = client.options(
        "/v1/auth/signin",
        headers={
            "Origin": "https://atomica.vercel.app",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "https://atomica.vercel.app"
    assert response.headers["access-control-allow-credentials"] == "true"


def test_cors_rejects_disallowed_origin(client):
    response = client.options(
        "/v1/auth/signin",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )

    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


@pytest.mark.parametrize(
    "origin",
    [None, "not-an-origin", "https://atomica.vercel.app/", "https://evil.example"],
)
def test_cookie_authenticated_unsafe_request_requires_allowed_origin(client, origin):
    client.cookies.set("atomica_session", "fake")
    headers = {"Origin": origin} if origin else {}

    response = client.post("/v1/auth/signout", headers=headers)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_cookie_authenticated_unsafe_request_allows_configured_origin(client):
    client.cookies.set("atomica_session", "fake")

    response = client.post(
        "/v1/auth/signout",
        headers={"Origin": "https://atomica.vercel.app"},
    )

    assert response.status_code == 200
