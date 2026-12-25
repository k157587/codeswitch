"""SQLite persistence layer for CodeSwitch Bench runs, results, and QA reports."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

DB_PATH = Path(__file__).parent / "codeswitch.db"


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, ddl: str) -> None:
    cols = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {ddl}")


def init_db() -> None:
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS runs (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                tts_model TEXT NOT NULL,
                stt_model TEXT NOT NULL,
                stt_mode TEXT NOT NULL,
                category TEXT NOT NULL,
                language_code TEXT NOT NULL,
                speakers_json TEXT NOT NULL,
                pace REAL NOT NULL,
                pitch REAL NOT NULL,
                loudness REAL NOT NULL,
                temperature REAL NOT NULL,
                speech_sample_rate INTEGER NOT NULL DEFAULT 22050,
                dict_id TEXT,
                prompt_count INTEGER NOT NULL DEFAULT 0,
                avg_wer REAL NOT NULL DEFAULT 0,
                avg_cer REAL NOT NULL DEFAULT 0,
                avg_latency_ms REAL NOT NULL DEFAULT 0,
                avg_digit_retention REAL NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT 'completed'
            );

            CREATE TABLE IF NOT EXISTS results (
                id TEXT PRIMARY KEY,
                run_id TEXT NOT NULL,
                prompt_id TEXT NOT NULL,
                category TEXT NOT NULL,
                original_text TEXT NOT NULL,
                language_code TEXT NOT NULL,
                speaker TEXT NOT NULL,
                audio_filename TEXT,
                transcript TEXT,
                tts_latency_ms REAL,
                stt_latency_ms REAL,
                wer REAL,
                cer REAL,
                digit_retention REAL,
                diff_tokens_json TEXT NOT NULL DEFAULT '[]',
                warnings_json TEXT NOT NULL DEFAULT '[]',
                mos_rating INTEGER,
                failure_tags_json TEXT NOT NULL DEFAULT '[]',
                error TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS qa_reports (
                id TEXT PRIMARY KEY,
                run_id TEXT NOT NULL,
                markdown TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (run_id) REFERENCES runs(id) ON DELETE CASCADE
            );
            """
        )
        # Safe migrations for pre-existing databases
        _ensure_column(conn, "runs", "speech_sample_rate", "INTEGER NOT NULL DEFAULT 22050")
        _ensure_column(conn, "runs", "dict_id", "TEXT")
        _ensure_column(conn, "results", "warnings_json", "TEXT NOT NULL DEFAULT '[]'")


def _deserialize_run(row: sqlite3.Row) -> dict[str, Any]:
    keys = set(row.keys())
    return {
        "id": row["id"],
        "created_at": row["created_at"],
        "tts_model": row["tts_model"],
        "stt_model": row["stt_model"],
        "stt_mode": row["stt_mode"],
        "category": row["category"],
        "language_code": row["language_code"],
        "speakers": json.loads(row["speakers_json"]),
        "pace": row["pace"],
        "pitch": row["pitch"],
        "loudness": row["loudness"],
        "temperature": row["temperature"],
        "speech_sample_rate": row["speech_sample_rate"] if "speech_sample_rate" in keys else 22050,
        "dict_id": row["dict_id"] if "dict_id" in keys else None,
        "prompt_count": row["prompt_count"],
        "avg_wer": row["avg_wer"],
        "avg_cer": row["avg_cer"],
        "avg_latency_ms": row["avg_latency_ms"],
        "avg_digit_retention": row["avg_digit_retention"],
        "status": row["status"],
    }


def _deserialize_result(row: sqlite3.Row) -> dict[str, Any]:
    keys = set(row.keys())
    warnings_raw = row["warnings_json"] if "warnings_json" in keys else "[]"
    return {
        "id": row["id"],
        "run_id": row["run_id"],
        "prompt_id": row["prompt_id"],
        "category": row["category"],
        "original_text": row["original_text"],
        "language_code": row["language_code"],
        "speaker": row["speaker"],
        "audio_url": f"/audio/{row['audio_filename']}" if row["audio_filename"] else None,
        "audio_filename": row["audio_filename"],
        "transcript": row["transcript"],
        "tts_latency_ms": row["tts_latency_ms"],
        "stt_latency_ms": row["stt_latency_ms"],
        "wer": row["wer"],
        "cer": row["cer"],
        "digit_retention": row["digit_retention"],
        "diff_tokens": json.loads(row["diff_tokens_json"] or "[]"),
        "warnings": json.loads(warnings_raw or "[]"),
        "mos_rating": row["mos_rating"],
        "failure_tags": json.loads(row["failure_tags_json"] or "[]"),
        "error": row["error"],
        "created_at": row["created_at"],
    }


def create_run(run: dict[str, Any]) -> None:
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO runs (
                id, created_at, tts_model, stt_model, stt_mode, category,
                language_code, speakers_json, pace, pitch, loudness, temperature,
                speech_sample_rate, dict_id, prompt_count, avg_wer, avg_cer,
                avg_latency_ms, avg_digit_retention, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run["id"],
                run["created_at"],
                run["tts_model"],
                run["stt_model"],
                run["stt_mode"],
                run["category"],
                run["language_code"],
                json.dumps(run["speakers"]),
                run["pace"],
                run["pitch"],
                run["loudness"],
                run["temperature"],
                run.get("speech_sample_rate", 22050),
                run.get("dict_id"),
                run["prompt_count"],
                run["avg_wer"],
                run["avg_cer"],
                run["avg_latency_ms"],
                run["avg_digit_retention"],
                run["status"],
            ),
        )


def insert_result(result: dict[str, Any]) -> None:
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO results (
                id, run_id, prompt_id, category, original_text, language_code,
                speaker, audio_filename, transcript, tts_latency_ms, stt_latency_ms,
                wer, cer, digit_retention, diff_tokens_json, warnings_json,
                mos_rating, failure_tags_json, error, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                result["id"],
                result["run_id"],
                result["prompt_id"],
                result["category"],
                result["original_text"],
                result["language_code"],
                result["speaker"],
                result.get("audio_filename"),
                result.get("transcript"),
                result.get("tts_latency_ms"),
                result.get("stt_latency_ms"),
                result.get("wer"),
                result.get("cer"),
                result.get("digit_retention"),
                json.dumps(result.get("diff_tokens", [])),
                json.dumps(result.get("warnings", [])),
                result.get("mos_rating"),
                json.dumps(result.get("failure_tags", [])),
                result.get("error"),
                result["created_at"],
            ),
        )


def finalize_run(run_id: str, aggregates: dict[str, Any], status: str = "completed") -> None:
    with get_conn() as conn:
        conn.execute(
            """
            UPDATE runs
            SET prompt_count = ?, avg_wer = ?, avg_cer = ?, avg_latency_ms = ?,
                avg_digit_retention = ?, status = ?
            WHERE id = ?
            """,
            (
                aggregates["prompt_count"],
                aggregates["avg_wer"],
                aggregates["avg_cer"],
                aggregates["avg_latency_ms"],
                aggregates["avg_digit_retention"],
                status,
                run_id,
            ),
        )


def list_runs(limit: int = 30) -> list[dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM runs ORDER BY created_at DESC LIMIT ?", (limit,)
        ).fetchall()
        return [_deserialize_run(r) for r in rows]


def get_run(run_id: str) -> dict[str, Any] | None:
    with get_conn() as conn:
        run_row = conn.execute("SELECT * FROM runs WHERE id = ?", (run_id,)).fetchone()
        if not run_row:
            return None
        res_rows = conn.execute(
            "SELECT * FROM results WHERE run_id = ? ORDER BY created_at ASC", (run_id,)
        ).fetchall()
        report_row = conn.execute(
            "SELECT * FROM qa_reports WHERE run_id = ? ORDER BY created_at DESC LIMIT 1",
            (run_id,),
        ).fetchone()
        data = _deserialize_run(run_row)
        data["results"] = [_deserialize_result(r) for r in res_rows]
        data["latest_report"] = (
            {
                "id": report_row["id"],
                "markdown": report_row["markdown"],
                "created_at": report_row["created_at"],
            }
            if report_row
            else None
        )
        return data


def delete_run(run_id: str) -> bool:
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM runs WHERE id = ?", (run_id,))
        return cur.rowcount > 0


def update_result_feedback(
    result_id: str,
    mos_rating: int | None = None,
    failure_tags: list[str] | None = None,
) -> dict[str, Any] | None:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM results WHERE id = ?", (result_id,)).fetchone()
        if not row:
            return None
        new_mos = mos_rating if mos_rating is not None else row["mos_rating"]
        new_tags = (
            json.dumps(failure_tags)
            if failure_tags is not None
            else row["failure_tags_json"]
        )
        conn.execute(
            "UPDATE results SET mos_rating = ?, failure_tags_json = ? WHERE id = ?",
            (new_mos, new_tags, result_id),
        )
        updated = conn.execute("SELECT * FROM results WHERE id = ?", (result_id,)).fetchone()
        return _deserialize_result(updated)


def save_qa_report(report_id: str, run_id: str, markdown: str, created_at: str) -> None:
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO qa_reports (id, run_id, markdown, created_at) VALUES (?, ?, ?, ?)",
            (report_id, run_id, markdown, created_at),
        )
