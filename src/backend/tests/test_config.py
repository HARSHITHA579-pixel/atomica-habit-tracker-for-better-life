import pytest

from app.core.config import Settings


def production_settings(**overrides) -> Settings:
    values = {
        "app_env": "production",
        "database_url": "postgresql://atomica:secret@db:5432/atomica",
        "secret_key": "s" * 48,
        "cookie_secure": True,
        "cookie_samesite": "none",
        "allowed_origins": "https://atomica.vercel.app",
        "trust_proxy": True,
        "llm_provider": "mock",
    }
    values.update(overrides)
    return Settings(**values)


def test_production_rejects_insecure_defaults():
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        production_settings(secret_key="dev-only-change-me").validate_for_runtime()
    with pytest.raises(RuntimeError, match="COOKIE_SECURE"):
        production_settings(cookie_secure=False).validate_for_runtime()
    with pytest.raises(RuntimeError, match="ALLOWED_ORIGINS"):
        production_settings(allowed_origins="").validate_for_runtime()
    with pytest.raises(RuntimeError, match="ALLOWED_ORIGINS"):
        production_settings(allowed_origins="https://*.vercel.app").validate_for_runtime()
    with pytest.raises(RuntimeError, match="TRUST_PROXY"):
        production_settings(trust_proxy=False).validate_for_runtime()
    with pytest.raises(RuntimeError, match="PostgreSQL"):
        production_settings(database_url="sqlite:///./atomica.db").validate_for_runtime()


def test_production_accepts_secure_configuration():
    production_settings().validate_for_runtime()
