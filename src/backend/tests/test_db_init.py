from types import SimpleNamespace
from unittest.mock import patch

from app.core import db


def test_production_init_db_does_not_create_tables(monkeypatch):
    monkeypatch.setattr(db, "_settings", SimpleNamespace(is_production=True))
    with patch.object(db.Base.metadata, "create_all") as create_all:
        db.init_db()
    create_all.assert_not_called()


def test_development_init_db_creates_tables(monkeypatch):
    monkeypatch.setattr(db, "_settings", SimpleNamespace(is_production=False))
    with patch.object(db.Base.metadata, "create_all") as create_all:
        db.init_db()
    create_all.assert_called_once_with(db.engine)
