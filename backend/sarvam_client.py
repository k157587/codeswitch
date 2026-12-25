"""Async Sarvam AI client for Bulbul TTS, Saaras STT, and Sarvam-105B LLM."""

from __future__ import annotations

import base64
import json
import os
import re
import time
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
load_dotenv(Path(__file__).resolve().parent / ".env")

BASE_URL = os.getenv("SARVAM_BASE_URL", "https://api.sarvam.ai").rstrip("/")
DEFAULT_TTS_MODEL = os.getenv("TTS_MODEL", "bulbul:v4-flash")
DEFAULT_STT_MODEL = os.getenv("STT_MODEL", "saaras:v4")
DEFAULT_LLM_MODEL = os.getenv("LLM_MODEL", "sarvam-105b")


def get_api_key() -> str:
    return os.getenv("SARVAM_API_KEY", "").strip()


def get_config_summary() -> dict[str, Any]:
    key = get_api_key()
    return {
        "api_key_configured": bool(key and key != "your_sarvam_api_key_here"),
        "base_url": BASE_URL,
        "tts_model": os.getenv("TTS_MODEL", DEFAULT_TTS_MODEL),
        "stt_model": os.getenv("STT_MODEL", DEFAULT_STT_MODEL),
        "llm_model": os.getenv("LLM_MODEL", DEFAULT_LLM_MODEL),
    }


def _headers(json_content: bool = True) -> dict[str, str]:
    api_key = get_api_key()
    if not api_key or api_key == "your_sarvam_api_key_here":
        raise RuntimeError(
            "SARVAM_API_KEY is not configured. Add it to .env or export it in your shell."
        )
    hdrs = {"api-subscription-key": api_key}
    if json_content:
        hdrs["Content-Type"] = "application/json"
    return hdrs


async def synthesize_tts(
    *,
    text: str,
    speaker: str,
    language_code: str,
    output_path: Path,
    model: str | None = None,
    pace: float = 1.0,
    pitch: float = 0.0,
    loudness: float = 1.0,
    temperature: float = 0.6,
) -> dict[str, Any]:
    """
    Call POST /text-to-speech, measure exact wall-clock latency (ms), and save WAV file.
    """
    tts_model = model or os.getenv("TTS_MODEL", DEFAULT_TTS_MODEL)
    payload: dict[str, Any] = {
        "text": text,
        "language_code": language_code,
        "model": tts_model,
        "speaker": speaker,
        "pace": pace,
        "pitch": pitch,
        "loudness": loudness,
        "temperature": temperature,
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        t0 = time.perf_counter()
        resp = await client.post(
            f"{BASE_URL}/text-to-speech",
            headers=_headers(json_content=True),
            json=payload,
        )
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 1)

    if resp.status_code >= 400:
        raise RuntimeError(f"Sarvam TTS error ({resp.status_code}): {resp.text[:400]}")

    data = resp.json()
    audios = data.get("audios") or []
    if not audios:
        raise RuntimeError("Sarvam TTS returned no audio data.")

    audio_bytes = base64.b64decode(audios[0])
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_bytes(audio_bytes)

    return {
        "request_id": data.get("request_id"),
        "latency_ms": latency_ms,
        "audio_bytes_len": len(audio_bytes),
        "model": tts_model,
    }


async def transcribe_stt(
    *,
    audio_path: Path,
    mode: str = "codemix",
    language_code: str | None = None,
    model: str | None = None,
) -> dict[str, Any]:
    """
    Call POST /speech-to-text with multipart WAV upload using Saaras v4.
    """
    stt_model = model or os.getenv("STT_MODEL", DEFAULT_STT_MODEL)
    audio_bytes = audio_path.read_bytes()

    form_data: dict[str, str] = {
        "model": stt_model,
        "mode": mode,
    }
    if language_code:
        form_data["language_code"] = language_code

    files = {
        "file": (audio_path.name, audio_bytes, "audio/wav"),
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        t0 = time.perf_counter()
        resp = await client.post(
            f"{BASE_URL}/speech-to-text",
            headers=_headers(json_content=False),
            data=form_data,
            files=files,
        )
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 1)

    if resp.status_code >= 400:
        raise RuntimeError(f"Sarvam STT error ({resp.status_code}): {resp.text[:400]}")

    data = resp.json()
    return {
        "transcript": data.get("transcript", "").strip(),
        "language_code": data.get("language_code"),
        "latency_ms": latency_ms,
        "model": stt_model,
    }


def _extract_json_array(raw: str) -> list[dict[str, Any]]:
    cleaned = raw.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
    if fence:
        cleaned = fence.group(1).strip()
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, list):
            return parsed
        if isinstance(parsed, dict):
            for key in ("prompts", "test_cases", "items", "data"):
                if isinstance(parsed.get(key), list):
                    return parsed[key]
    except json.JSONDecodeError:
        pass
    match = re.search(r"\[[\s\S]*\]", cleaned)
    if match:
        parsed = json.loads(match.group(0))
        if isinstance(parsed, list):
            return parsed
    raise ValueError(f"Could not parse JSON array from LLM output: {raw[:240]}")


async def _chat_completion(messages: list[dict[str, str]], temperature: float = 0.4, max_tokens: int = 1200) -> str:
    llm_model = os.getenv("LLM_MODEL", DEFAULT_LLM_MODEL)
    payload = {
        "model": llm_model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    async with httpx.AsyncClient(timeout=90.0) as client:
        resp = await client.post(
            f"{BASE_URL}/v1/chat/completions",
            headers=_headers(json_content=True),
            json=payload,
        )
    if resp.status_code >= 400:
        raise RuntimeError(f"Sarvam LLM error ({resp.status_code}): {resp.text[:400]}")
    data = resp.json()
    choices = data.get("choices") or []
    if not choices:
        raise RuntimeError("Sarvam LLM returned empty choices.")
    return (choices[0].get("message") or {}).get("content", "").strip()


async def generate_adversarial_prompts(category: str, language_code: str = "en-IN", count: int = 5) -> list[dict[str, Any]]:
    """Use Sarvam 105B to generate strict JSON adversarial Indian TTS test cases."""
    system_prompt = (
        "You are a senior speech QA engineer stress-testing Indian Text-to-Speech (TTS) models. "
        "Respond ONLY with a valid JSON array (no prose, no markdown fences). "
        "Each element must have keys: 'text' (string, realistic tricky Indian prompt under 180 chars), "
        "'language_code' (string BCP-47 like 'en-IN' or 'hi-IN'), and 'notes' (short string explaining the trap)."
    )
    user_prompt = (
        f"Generate exactly {count} adversarial Indian TTS test cases for category: '{category}'. "
        f"Target language_code: '{language_code}'. "
        "Make them genuinely hard for TTS normalizers and pronunciation: leading zeros, Indian lakh/crore formats, "
        "acronyms, code-switching, IFSC/UPI/PAN codes, dosage patterns, or tricky dates."
    )
    raw = await _chat_completion(
        [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0.6,
        max_tokens=1000,
    )
    items = _extract_json_array(raw)
    cleaned: list[dict[str, Any]] = []
    for item in items[:count]:
        if isinstance(item, dict) and item.get("text"):
            cleaned.append(
                {
                    "text": str(item["text"]).strip(),
                    "language_code": str(item.get("language_code") or language_code),
                    "notes": str(item.get("notes") or f"AI-generated adversarial case for {category}"),
                    "category": category,
                }
            )
    return cleaned


async def generate_qa_feedback_report(run_summary: dict[str, Any], failed_rows: list[dict[str, Any]]) -> str:
    """Use Sarvam 105B to analyze failed rows in a benchmark run and output Markdown for Discord."""
    system_prompt = (
        "You are a concise, technical speech QA lead writing an automated TTS benchmark report "
        "ready to paste into Discord. Use clean Markdown (headers, bullet lists, compact bold metrics). "
        "Identify concrete failure patterns (digit drops, acronym spelling, code-switch slips, prosody/latency outliers) "
        "and provide actionable recommendations for model/normalizer tuning."
    )
    compact_rows = [
        {
            "speaker": r.get("speaker"),
            "category": r.get("category"),
            "original": r.get("original_text"),
            "transcript": r.get("transcript"),
            "wer": r.get("wer"),
            "cer": r.get("cer"),
            "digit_retention": r.get("digit_retention"),
            "latency_ms": r.get("tts_latency_ms"),
            "mos_rating": r.get("mos_rating"),
            "tags": r.get("failure_tags"),
            "error": r.get("error"),
        }
        for r in failed_rows[:20]
    ]
    user_prompt = (
        f"Run Metadata:\n{json.dumps(run_summary, indent=2)}\n\n"
        f"Flagged / Failed Rows ({len(compact_rows)} shown):\n{json.dumps(compact_rows, indent=2, ensure_ascii=False)}\n\n"
        "Write a crisp Discord-ready Markdown QA report with sections:\n"
        "1. Run Summary\n"
        "2. Top Failure Patterns\n"
        "3. Voice-by-Voice Notes\n"
        "4. Worst Offenders (short quotes)\n"
        "5. Actionable Fixes for Bulbul v4"
    )
    return await _chat_completion(
        [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0.3,
        max_tokens=1200,
    )
