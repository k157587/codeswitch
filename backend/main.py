"""CodeSwitch Bench — FastAPI Backend for Sarvam AI Bulbul v4 Pro TTS QA."""

from __future__ import annotations

import json
import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

try:
    from . import database, metrics, sarvam_client
except ImportError:
    import database
    import metrics
    import sarvam_client

BASE_DIR = Path(__file__).resolve().parent
AUDIO_DIR = BASE_DIR / "audio"
TEST_SUITE_PATH = BASE_DIR / "test_suite.json"

load_dotenv(BASE_DIR.parent / ".env")
load_dotenv(BASE_DIR / ".env")

AUDIO_DIR.mkdir(parents=True, exist_ok=True)
database.init_db()

app = FastAPI(
    title="CodeSwitch Bench API",
    description="Automated QA & stress-test dashboard backend for Sarvam AI Bulbul v4 TTS.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/audio", StaticFiles(directory=str(AUDIO_DIR)), name="audio")


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _load_test_suite() -> list[dict[str, Any]]:
    if not TEST_SUITE_PATH.exists():
        return []
    return json.loads(TEST_SUITE_PATH.read_text(encoding="utf-8"))


def _save_test_suite(items: list[dict[str, Any]]) -> None:
    TEST_SUITE_PATH.write_text(
        json.dumps(items, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )


def _slugify(value: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_-]+", "-", value).strip("-").lower() or "item"


# ---------------------------------------------------------------------------
# Request / Response Models
# ---------------------------------------------------------------------------

class CreateRunRequest(BaseModel):
    category: str = Field(default="All")
    language_code: str = Field(default="en-IN")
    speakers: list[str] = Field(min_length=1, max_length=3)
    stt_mode: str = Field(default="codemix", pattern="^(verbatim|codemix|transcribe|translit)$")
    pace: float = Field(default=1.0, ge=0.5, le=2.0)
    pitch: float = Field(default=0.0, ge=-0.5, le=0.5)
    loudness: float = Field(default=1.0, ge=0.1, le=2.5)
    temperature: float | None = Field(default=0.6, ge=0.01, le=1.0)
    speech_sample_rate: int = Field(default=22050)
    dict_id: str | None = Field(default=None)
    prompt_ids: list[str] | None = None
    max_prompts: int | None = Field(default=None, ge=1, le=50)
    tts_model: str | None = None


class GeneratePromptsRequest(BaseModel):
    category: str = Field(min_length=2, max_length=80)
    language_code: str = Field(default="en-IN")
    count: int = Field(default=5, ge=1, le=10)


class AddPromptRequest(BaseModel):
    category: str = Field(min_length=2, max_length=80)
    language_code: str = Field(default="en-IN")
    text: str = Field(min_length=3, max_length=500)
    notes: str = Field(default="Custom prompt")


class FeedbackUpdateRequest(BaseModel):
    mos_rating: int | None = Field(default=None, ge=1, le=5)
    failure_tags: list[str] | None = None


# ---------------------------------------------------------------------------
# Health & Config
# ---------------------------------------------------------------------------

@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "CodeSwitch Bench",
        **sarvam_client.get_config_summary(),
    }


# ---------------------------------------------------------------------------
# Test Suite Management
# ---------------------------------------------------------------------------

@app.get("/api/test-suite")
def get_test_suite(category: str | None = Query(default=None)) -> dict[str, Any]:
    prompts = _load_test_suite()
    categories = sorted({p["category"] for p in prompts})
    if category and category != "All":
        prompts = [p for p in prompts if p["category"] == category]
    return {"prompts": prompts, "categories": categories, "total": len(prompts)}


@app.post("/api/test-suite/prompts")
def add_prompt(req: AddPromptRequest) -> dict[str, Any]:
    prompts = _load_test_suite()
    new_prompt = {
        "id": f"custom-{uuid.uuid4().hex[:6]}",
        "category": req.category.strip(),
        "language_code": req.language_code.strip(),
        "text": req.text.strip(),
        "notes": req.notes.strip(),
    }
    prompts.append(new_prompt)
    _save_test_suite(prompts)
    return {"prompt": new_prompt}


@app.delete("/api/test-suite/prompts/{prompt_id}")
def delete_prompt(prompt_id: str) -> dict[str, Any]:
    prompts = _load_test_suite()
    filtered = [p for p in prompts if p["id"] != prompt_id]
    if len(filtered) == len(prompts):
        raise HTTPException(status_code=404, detail="Prompt not found.")
    _save_test_suite(filtered)
    return {"deleted": prompt_id}


@app.post("/api/test-suite/generate")
async def generate_prompts(req: GeneratePromptsRequest) -> dict[str, Any]:
    try:
        generated = await sarvam_client.generate_adversarial_prompts(
            category=req.category.strip(),
            language_code=req.language_code.strip(),
            count=req.count,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Generation failed: {exc}") from exc

    prompts = _load_test_suite()
    added = []
    prefix = _slugify(req.category)[:8]
    for item in generated:
        entry = {
            "id": f"ai-{prefix}-{uuid.uuid4().hex[:5]}",
            "category": item["category"],
            "language_code": item["language_code"],
            "text": item["text"],
            "notes": item["notes"],
        }
        prompts.append(entry)
        added.append(entry)
    _save_test_suite(prompts)
    return {"added": added, "count": len(added)}


# ---------------------------------------------------------------------------
# Benchmark Runs
# ---------------------------------------------------------------------------

@app.post("/api/runs")
async def create_and_execute_run(req: CreateRunRequest) -> dict[str, Any]:
    speakers = [s.strip() for s in req.speakers if s.strip()]
    if not speakers:
        raise HTTPException(status_code=400, detail="Provide at least one speaker ID.")

    all_prompts = _load_test_suite()
    if req.prompt_ids:
        id_set = set(req.prompt_ids)
        selected = [p for p in all_prompts if p["id"] in id_set]
    elif req.category and req.category != "All":
        selected = [p for p in all_prompts if p["category"] == req.category]
    else:
        selected = list(all_prompts)

    if req.max_prompts:
        selected = selected[: req.max_prompts]

    if not selected:
        raise HTTPException(status_code=404, detail="No test prompts match the selected filter.")

    cfg = sarvam_client.get_config_summary()
    if not cfg["api_key_configured"]:
        raise HTTPException(
            status_code=400,
            detail="SARVAM_API_KEY is not configured. Set it in .env and restart the backend.",
        )

    tts_model = req.tts_model or cfg["tts_model"]
    stt_model = cfg["stt_model"]
    run_id = f"run-{uuid.uuid4().hex[:8]}"
    created_at = _utc_now_iso()

    # Validate 500-char limit upfront for Bulbul v4 Pro
    if "v4-pro" in tts_model.lower():
        over_limit = [
            f"{p['id']} ({len(p['text'])} chars)"
            for p in selected
            if len(p["text"]) > sarvam_client.PRO_MAX_CHARS
        ]
        if over_limit:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Bulbul v4 Pro enforces a {sarvam_client.PRO_MAX_CHARS}-character limit "
                    f"(including tags). Exceeded by: {', '.join(over_limit)}"
                ),
            )

    database.create_run(
        {
            "id": run_id,
            "created_at": created_at,
            "tts_model": tts_model,
            "stt_model": stt_model,
            "stt_mode": req.stt_mode,
            "category": req.category,
            "language_code": req.language_code,
            "speakers": speakers,
            "pace": req.pace,
            "pitch": req.pitch,
            "loudness": req.loudness,
            "temperature": req.temperature if req.temperature is not None else 0.6,
            "speech_sample_rate": req.speech_sample_rate,
            "dict_id": req.dict_id.strip() if req.dict_id and req.dict_id.strip() else None,
            "prompt_count": len(selected) * len(speakers),
            "avg_wer": 0.0,
            "avg_cer": 0.0,
            "avg_latency_ms": 0.0,
            "avg_digit_retention": 0.0,
            "status": "running",
        }
    )

    wers: list[float] = []
    cers: list[float] = []
    latencies: list[float] = []
    digits: list[float] = []
    error_count = 0

    for prompt in selected:
        lang = req.language_code if req.language_code != "auto" else prompt.get("language_code", "en-IN")
        for speaker in speakers:
            res_id = f"res-{uuid.uuid4().hex[:8]}"
            audio_filename = f"{run_id}_{_slugify(prompt['id'])}_{_slugify(speaker)}.wav"
            audio_path = AUDIO_DIR / audio_filename

            record: dict[str, Any] = {
                "id": res_id,
                "run_id": run_id,
                "prompt_id": prompt["id"],
                "category": prompt["category"],
                "original_text": prompt["text"],
                "language_code": lang,
                "speaker": speaker,
                "audio_filename": None,
                "transcript": None,
                "tts_latency_ms": None,
                "stt_latency_ms": None,
                "wer": None,
                "cer": None,
                "digit_retention": None,
                "diff_tokens": [],
                "warnings": [],
                "mos_rating": None,
                "failure_tags": [],
                "error": None,
                "created_at": _utc_now_iso(),
            }

            try:
                tts_out = await sarvam_client.synthesize_tts(
                    text=prompt["text"],
                    speaker=speaker,
                    language_code=lang,
                    output_path=audio_path,
                    model=tts_model,
                    pace=req.pace,
                    pitch=req.pitch,
                    loudness=req.loudness,
                    temperature=req.temperature,
                    speech_sample_rate=req.speech_sample_rate,
                    dict_id=req.dict_id,
                )
                record["audio_filename"] = audio_filename
                record["tts_latency_ms"] = tts_out["latency_ms"]
                record["warnings"] = tts_out.get("warnings", [])

                stt_out = await sarvam_client.transcribe_stt(
                    audio_path=audio_path,
                    mode=req.stt_mode,
                    language_code=lang,
                    model=stt_model,
                )
                record["transcript"] = stt_out["transcript"]
                record["stt_latency_ms"] = stt_out["latency_ms"]

                ev = metrics.evaluate_pair(prompt["text"], stt_out["transcript"])
                record["wer"] = ev["wer"]
                record["cer"] = ev["cer"]
                record["digit_retention"] = ev["digit_retention"]
                record["diff_tokens"] = ev["diff_tokens"]

                wers.append(ev["wer"])
                cers.append(ev["cer"])
                latencies.append(tts_out["latency_ms"])
                digits.append(ev["digit_retention"])
            except Exception as exc:
                error_count += 1
                record["error"] = str(exc)

            database.insert_result(record)

    aggregates = {
        "prompt_count": len(selected) * len(speakers),
        "avg_wer": round(sum(wers) / len(wers), 2) if wers else 0.0,
        "avg_cer": round(sum(cers) / len(cers), 2) if cers else 0.0,
        "avg_latency_ms": round(sum(latencies) / len(latencies), 1) if latencies else 0.0,
        "avg_digit_retention": round(sum(digits) / len(digits), 1) if digits else 0.0,
    }
    status = "completed_with_errors" if error_count and wers else ("failed" if error_count and not wers else "completed")
    database.finalize_run(run_id, aggregates, status=status)

    full_run = database.get_run(run_id)
    return full_run or {"id": run_id}


@app.get("/api/runs")
def list_runs() -> dict[str, Any]:
    return {"runs": database.list_runs()}


@app.get("/api/runs/{run_id}")
def get_run(run_id: str) -> dict[str, Any]:
    run = database.get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found.")
    return run


@app.delete("/api/runs/{run_id}")
def delete_run(run_id: str) -> dict[str, Any]:
    run = database.get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found.")
    for r in run.get("results", []):
        fn = r.get("audio_filename")
        if fn:
            p = AUDIO_DIR / fn
            if p.exists():
                p.unlink(missing_ok=True)
    database.delete_run(run_id)
    return {"deleted": run_id}


@app.patch("/api/results/{result_id}")
def update_result(result_id: str, req: FeedbackUpdateRequest) -> dict[str, Any]:
    updated = database.update_result_feedback(
        result_id=result_id,
        mos_rating=req.mos_rating,
        failure_tags=req.failure_tags,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Result not found.")
    return updated


@app.post("/api/runs/{run_id}/report")
async def generate_report(run_id: str) -> dict[str, Any]:
    run = database.get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found.")

    results = run.get("results", [])
    flagged = [
        r
        for r in results
        if r.get("error")
        or (r.get("warnings") and len(r["warnings"]) > 0)
        or (r.get("wer") is not None and r["wer"] >= 15.0)
        or (r.get("digit_retention") is not None and r["digit_retention"] < 100.0)
        or (r.get("failure_tags") and len(r["failure_tags"]) > 0)
        or (r.get("mos_rating") is not None and r["mos_rating"] <= 3)
    ]
    if not flagged:
        # Still provide the top 5 highest-WER rows for qualitative review
        flagged = sorted(
            results, key=lambda x: (x.get("wer") or 0.0), reverse=True
        )[:5]

    run_summary = {
        "run_id": run["id"],
        "tts_model": run["tts_model"],
        "stt_model": run["stt_model"],
        "stt_mode": run["stt_mode"],
        "category": run["category"],
        "language_code": run["language_code"],
        "speakers": run["speakers"],
        "pace": run["pace"],
        "pitch": run["pitch"],
        "loudness": run["loudness"],
        "temperature": run["temperature"],
        "total_items": len(results),
        "avg_wer": run["avg_wer"],
        "avg_cer": run["avg_cer"],
        "avg_latency_ms": run["avg_latency_ms"],
        "avg_digit_retention": run["avg_digit_retention"],
    }

    try:
        markdown = await sarvam_client.generate_qa_feedback_report(run_summary, flagged)
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Report generation failed: {exc}") from exc

    report_id = f"rep-{uuid.uuid4().hex[:8]}"
    created_at = _utc_now_iso()
    database.save_qa_report(report_id, run_id, markdown, created_at)

    return {
        "id": report_id,
        "run_id": run_id,
        "markdown": markdown,
        "created_at": created_at,
        "analyzed_rows": len(flagged),
    }


@app.get("/api/runs/{run_id}/export")
def export_run(run_id: str) -> dict[str, Any]:
    run = database.get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail="Run not found.")
    return run
