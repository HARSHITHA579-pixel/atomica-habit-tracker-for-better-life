"""Safely initialize or migrate an Atomica database."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect, text

from app import models  # noqa: F401
from app.core.db import Base, engine
EXPECTED_TABLES = set(Base.metadata.tables)


def _revision(conn) -> str | None:
    inspector = inspect(conn)
    tables = set(inspector.get_table_names())
    if "alembic_version" not in tables:
        return None
    rows = conn.execute(text("SELECT version_num FROM alembic_version")).fetchall()
    if len(rows) > 1:
        raise RuntimeError("Multiple Alembic revisions found; manual database review required.")
    return rows[0][0] if rows else None


def main() -> None:
    config = Config(str(ROOT / "alembic.ini"))
    with engine.connect() as conn:
        inspector = inspect(conn)
        tables = set(inspector.get_table_names())
        revision = _revision(conn)

    existing_app_tables = tables & EXPECTED_TABLES
    if revision:
        command.upgrade(config, "head")
    elif existing_app_tables:
        missing = EXPECTED_TABLES - existing_app_tables
        if missing:
            raise RuntimeError(
                "Partial existing Atomica schema detected; manual review required before migration."
            )
        command.stamp(config, "head")
    else:
        command.upgrade(config, "head")


if __name__ == "__main__":
    main()
