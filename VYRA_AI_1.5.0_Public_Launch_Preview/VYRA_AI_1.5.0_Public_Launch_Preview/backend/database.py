"""SQLite persistence for VYRA AI demo jobs and uploaded images."""
import sqlite3
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "vyra_ai.db"


def get_connection() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def initialize_database() -> None:
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                prompt TEXT NOT NULL,
                mode TEXT NOT NULL,
                style TEXT NOT NULL,
                aspect_ratio TEXT NOT NULL,
                duration INTEGER NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                demo INTEGER NOT NULL DEFAULT 1,
                uploaded_filename TEXT,
                message TEXT NOT NULL
            )
        """)
        # Safe, additive migration: existing jobs and their IDs are preserved.
        columns = {row["name"] for row in connection.execute("PRAGMA table_info(jobs)")}
        if "uploaded_image_id" not in columns:
            connection.execute("ALTER TABLE jobs ADD COLUMN uploaded_image_id TEXT")
        if "uploaded_image_url" not in columns:
            connection.execute("ALTER TABLE jobs ADD COLUMN uploaded_image_url TEXT")

        connection.execute("""
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                filename TEXT NOT NULL,
                stored_filename TEXT NOT NULL,
                content_type TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                duration REAL,
                created_at TEXT NOT NULL
            )
        """)
        connection.execute("""
            CREATE TABLE IF NOT EXISTS uploads (
                id TEXT PRIMARY KEY,
                original_filename TEXT NOT NULL,
                stored_filename TEXT NOT NULL,
                content_type TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                created_at TEXT NOT NULL
            )
        """)


def save_job(job: dict[str, Any]) -> None:
    with get_connection() as connection:
        connection.execute("""
            INSERT INTO jobs (
                id, prompt, mode, style, aspect_ratio, duration, status,
                created_at, demo, uploaded_filename, message,
                uploaded_image_id, uploaded_image_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            job["id"], job["prompt"], job["mode"], job["style"],
            job["aspect_ratio"], job["duration"], job["status"],
            job["created_at"], int(job["demo"]),
            job.get("uploaded_filename"), job["message"],
            job.get("uploaded_image_id"), job.get("uploaded_image_url")
        ))


def _job_dict(row):
    if row is None:
        return None
    job = dict(row)
    job["demo"] = bool(job["demo"])
    return job


def get_jobs() -> list[dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute("SELECT * FROM jobs ORDER BY created_at DESC").fetchall()
    return [_job_dict(row) for row in rows]


def get_job(job_id: str) -> dict[str, Any] | None:
    with get_connection() as connection:
        row = connection.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
    return _job_dict(row)


def clear_jobs() -> None:
    with get_connection() as connection:
        connection.execute("DELETE FROM jobs")


def save_upload(upload: dict[str, Any]) -> None:
    with get_connection() as connection:
        connection.execute("""
            INSERT INTO uploads (id, original_filename, stored_filename, content_type, size_bytes, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            upload["id"], upload["original_filename"], upload["stored_filename"],
            upload["content_type"], upload["size_bytes"], upload["created_at"]
        ))


def get_upload(upload_id: str) -> dict[str, Any] | None:
    with get_connection() as connection:
        row = connection.execute("SELECT * FROM uploads WHERE id = ?", (upload_id,)).fetchone()
    return dict(row) if row else None


def get_uploads() -> list[dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute("SELECT * FROM uploads ORDER BY created_at DESC").fetchall()
    return [dict(row) for row in rows]


def upload_is_used(upload_id: str) -> bool:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT 1 FROM jobs WHERE uploaded_image_id = ? LIMIT 1", (upload_id,)
        ).fetchone()
    return row is not None


def delete_upload(upload_id: str) -> None:
    with get_connection() as connection:
        connection.execute("DELETE FROM uploads WHERE id = ?", (upload_id,))


def save_project(project: dict[str, Any]) -> None:
    with get_connection() as connection:
        connection.execute("""
            INSERT INTO projects (id, name, filename, stored_filename, content_type, size_bytes, duration, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (project["id"], project["name"], project["filename"], project["stored_filename"],
              project["content_type"], project["size_bytes"], project.get("duration"), project["created_at"]))

def get_projects() -> list[dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute("SELECT * FROM projects ORDER BY created_at DESC").fetchall()
    return [dict(row) for row in rows]

def get_project(project_id: str) -> dict[str, Any] | None:
    with get_connection() as connection:
        row = connection.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
    return dict(row) if row else None

def delete_project(project_id: str) -> None:
    with get_connection() as connection:
        connection.execute("DELETE FROM projects WHERE id = ?", (project_id,))
