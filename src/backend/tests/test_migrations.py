import os
import sqlite3
import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]


def run_migrate(db_path: Path):
    env = os.environ.copy()
    env["DATABASE_URL"] = f"sqlite:///{db_path}"
    return subprocess.run(
        [sys.executable, "scripts/migrate.py"],
        cwd=BACKEND,
        env=env,
        capture_output=True,
        text=True,
    )


def test_fresh_database_migrates_and_is_idempotent(tmp_path):
    db_path = tmp_path / "fresh.db"
    result = run_migrate(db_path)
    assert result.returncode == 0, result.stderr

    conn = sqlite3.connect(db_path)
    tables = {row[0] for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert {
        "users",
        "habits",
        "habit_logs",
        "journal_entries",
        "chat_messages",
        "improvements",
        "notifications",
        "energy_overrides",
        "alembic_version",
    } <= tables
    assert conn.execute("SELECT version_num FROM alembic_version").fetchone() == ("0001_initial",)
    conn.close()

    result = run_migrate(db_path)
    assert result.returncode == 0, result.stderr


def test_existing_create_all_database_is_stamped(tmp_path):
    db_path = tmp_path / "existing.db"
    env = os.environ.copy()
    env["DATABASE_URL"] = f"sqlite:///{db_path}"
    init = subprocess.run(
        [
            sys.executable,
            "-c",
            "from app.core.db import init_db, SessionLocal; "
            "from app.models import User; "
            "init_db(); db=SessionLocal(); "
            "db.add(User(email='keep@example.com', password_hash='hash', "
            "first_name='Keep', full_name='Keep User')); db.commit(); db.close()",
        ],
        cwd=BACKEND,
        env=env,
        capture_output=True,
        text=True,
    )
    assert init.returncode == 0, init.stderr

    result = run_migrate(db_path)
    assert result.returncode == 0, result.stderr

    conn = sqlite3.connect(db_path)
    assert conn.execute("SELECT version_num FROM alembic_version").fetchone() == ("0001_initial",)
    assert conn.execute("SELECT email FROM users").fetchone() == ("keep@example.com",)
    conn.close()
