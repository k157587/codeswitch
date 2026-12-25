"""Sarvam AI client for Bulbul v4 Pro TTS (SDK), Saaras STT, and Sarvam-105B LLM."""

from __future__ import annotations

import asyncio
import base64
import json
import os
import re
import time
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv

try:
    from sarvamai import SarvamAI
    from sarvamai.core.api_error import ApiError as SarvamApiError
except ImportError:
    SarvamAI = None  # type: ignore[assignment]
    SarvamApiError = Exception  # type: ignore[assignment,misc]

load_dotenv(Path(__file__).resolve().parent.parent / ".env")
load_dotenv(Path(__file__).resolve().parent / ".env")

BASE_URL = os.getenv("SARVAM_BASE_URL", "https://api.sarvam.ai").rstrip("/")
DEFAULT_TTS_MODEL = os.getenv("TTS_MODEL", "bulbul:v4-pro")
DEFAULT_STT_MODEL = os.getenv("STT_MODEL", "saaras:v4")
DEFAULT_LLM_MODEL = os.getenv("LLM_MODEL", "sarvam-105b")
PRO_MAX_CHARS = 500
VALID_SAMPLE_RATES = {8000, 16000, 22050, 24000, 32000, 44100, 48000}

_sdk_client: Any = None
_sdk_client_key: str | None = None


def get_api_key() -> str:
    return os.getenv("SARVAM_API_KEY", "").strip()


def _get_sdk_client() -> Any:
    """Return a cached SarvamAI SDK client initialized with a 90-second timeout."""
    global _sdk_client, _sdk_client_key
    api_key = get_api_key()
    if not api_key or api_key == "your_sarvam_api_key_here":
        raise ValueError(
            "SARVAM_API_KEY is not configured. Add it to .env or export it in your environment."
        )
    if SarvamAI is None:
        raise RuntimeError(
            "sarvamai SDK is not installed. Run: pip install -r backend/requirements.txt"
        )
    if _sdk_client is None or _sdk_client_key != api_key:
        _sdk_client = SarvamAI(api_subscription_key=api_key, timeout=90)
        _sdk_client_key = api_key
    return _sdk_client


def get_config_summary() -> dict[str, Any]:
    key = get_api_key()
    return {
        "api_key_configured": bool(key and key != "your_sarvam_api_key_here"),
        "base_url": BASE_URL,
        "tts_model": os.getenv("TTS_MODEL", DEFAULT_TTS_MODEL),
        "stt_model": os.getenv("STT_MODEL", DEFAULT_STT_MODEL),
        "llm_model": os.getenv("LLM_MODEL", DEFAULT_LLM_MODEL),
        "sdk_available": SarvamAI is not None,
    }


def _headers(json_content: bool = True) -> dict[str, str]:
    api_key = get_api_key()
    if not api_key or api_key == "your_sarvam_api_key_here":
        raise ValueError(
            "SARVAM_API_KEY is not configured. Add it to .env or export it in your shell."
        )
    hdrs = {"api-subscription-key": api_key}
    if json_content:
        hdrs["Content-Type"] = "application/json"
    return hdrs


def _is_pro_model(model: str) -> bool:
    return "v4-pro" in (model or "").lower()


def _format_api_error(exc: Exception) -> str:
    """Extract the most exact error message from Sarvam SDK ApiError or generic exception."""
    status_code = getattr(exc, "status_code", None)
    body = getattr(exc, "body", None)
    if body is not None:
        if isinstance(body, dict):
            msg = (
                body.get("error", {}).get("message")
                if isinstance(body.get("error"), dict)
                else body.get("error") or body.get("message") or body.get("detail")
            )
            if msg:
                return f"Sarvam TTS error ({status_code}): {msg}" if status_code else str(msg)
        return f"Sarvam TTS error ({status_code}): {body}" if status_code else str(body)
    if status_code:
        return f"Sarvam TTS error ({status_code}): {exc}"
    return str(exc)


def _extract_warnings(response: Any) -> list[str]:
    """Normalize warnings from SDK response object or dict into a list of strings."""
    raw = None
    if isinstance(response, dict):
        raw = response.get("warnings")
    else:
        raw = getattr(response, "warnings", None)
        if raw is None and hasattr(response, "model_extra") and isinstance(response.model_extra, dict):
            raw = response.model_extra.get("warnings")
    if not raw:
        return []
    if isinstance(raw, list):
        return [str(w) for w in raw if w is not None and str(w).strip()]
    return [str(raw)]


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
    temperature: float | None = 0.6,
    speech_sample_rate: int = 22050,
    dict_id: str | None = None,
) -> dict[str, Any]:
    """
    Call Sarvam AI TTS via sarvamai SDK, measure exact wall-clock latency (ms),
    decode base64 response.audios[0] to a .wav file, and capture any warnings.
    """
    tts_model = (model or os.getenv("TTS_MODEL", DEFAULT_TTS_MODEL)).strip()
    is_pro = _is_pro_model(tts_model)

    if is_pro and len(text) > PRO_MAX_CHARS:
        raise ValueError(
            f"Prompt exceeds Bulbul v4 Pro {PRO_MAX_CHARS}-character limit "
            f"(got {len(text)} chars including tags). Trim the text and retry."
        )

    if speech_sample_rate not in VALID_SAMPLE_RATES:
        raise ValueError(
            f"Invalid speech_sample_rate {speech_sample_rate}. "
            f"Supported: {sorted(VALID_SAMPLE_RATES)}"
        )

    clamped_loudness = max(0.1, min(2.5, float(loudness)))
    kwargs: dict[str, Any] = {
        "text": text,
        "language_code": language_code,
        "model": tts_model,
        "speaker": speaker,
        "loudness": clamped_loudness,
        "speech_sample_rate": int(speech_sample_rate),
        "output_audio_codec": "wav",
    }

    if dict_id and dict_id.strip():
        kwargs["dict_id"] = dict_id.strip()

    # Bulbul v4 Pro ignores temperature; keep pace/pitch/temperature for Flash / non-Pro A/B tests.
    if not is_pro:
        kwargs["pace"] = float(pace)
        kwargs["pitch"] = float(pitch)
        if temperature is not None:
            kwargs["temperature"] = float(temperature)

    client = _get_sdk_client()

    def _call_sdk() -> tuple[Any, float]:
        t0 = time.perf_counter()
        resp = client.text_to_speech.convert(**kwargs)
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        return resp, elapsed_ms

    try:
        response, latency_ms = await asyncio.to_thread(_call_sdk)
    except SarvamApiError as exc:
        status_code = getattr(exc, "status_code", 400)
        message = _format_api_error(exc)
        if status_code == 400:
            raise ValueError(message) from exc
        raise RuntimeError(message) from exc
    except ValueError:
        raise
    except Exception as exc:
        raise RuntimeError(_format_api_error(exc)) from exc

    audios = (
        response.get("audios")
        if isinstance(response, dict)
        else getattr(response, "audios", None)
    ) or []
    if not audios:
        raise RuntimeError("Sarvam TTS returned no audio data.")

    audio_bytes = base64.b64decode(audios[0])
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_bytes(audio_bytes)

    warnings = _extract_warnings(response)
    request_id = (
        response.get("request_id")
        if isinstance(response, dict)
        else getattr(response, "request_id", None)
    )

    return {
        "request_id": request_id,
        "latency_ms": latency_ms,
        "audio_bytes_len": len(audio_bytes),
        "model": tts_model,
        "warnings": warnings,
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

    async with httpx.AsyncClient(timeout=90.0) as client:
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
        try:
            parsed = json.loads(match.group(0))
            if isinstance(parsed, list):
                return parsed
        except json.JSONDecodeError:
            pass
    # Fallback: salvage complete JSON objects if the array was truncated by max_tokens
    decoder = json.JSONDecoder()
    items: list[dict[str, Any]] = []
    idx = cleaned.find("{")
    while idx != -1:
        try:
            obj, end_idx = decoder.raw_decode(cleaned, idx)
            if isinstance(obj, dict) and obj.get("text"):
                items.append(obj)
            idx = cleaned.find("{", end_idx)
        except json.JSONDecodeError:
            break
    if items:
        return items
    raise ValueError(f"Could not parse JSON array from LLM output: {raw[:240]}")


async def _chat_completion(
    messages: list[dict[str, str]],
    temperature: float = 0.4,
    max_tokens: int | None = None,
    reasoning_effort: str | None = "low",
) -> str:
    llm_model = os.getenv("LLM_MODEL", DEFAULT_LLM_MODEL)
    token_budget = max_tokens or int(os.getenv("LLM_MAX_TOKENS", "8192"))
    payload: dict[str, Any] = {
        "model": llm_model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": token_budget,
    }
    if reasoning_effort and "conversations" not in llm_model.lower():
        payload["reasoning_effort"] = reasoning_effort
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
    msg = choices[0].get("message") or {}
    content = (msg.get("content") or "").strip()
    if not content:
        finish_reason = choices[0].get("finish_reason")
        raise RuntimeError(
            f"Sarvam LLM returned empty content (finish_reason={finish_reason}). "
            "If using a reasoning model like sarvam-105b, it may have exhausted max_tokens before emitting output."
        )
    return content


async def generate_adversarial_prompts(
    category: str, language_code: str = "en-IN", count: int = 5
) -> list[dict[str, Any]]:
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
        max_tokens=8192,
        reasoning_effort="low",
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


async def generate_qa_feedback_report(
    run_summary: dict[str, Any], failed_rows: list[dict[str, Any]]
) -> str:
    """Use Sarvam 105B to analyze failed rows in a benchmark run and output Markdown for Discord."""
    system_prompt = (
        "You are a concise, technical speech QA lead writing an automated TTS benchmark report "
        "ready to paste into Discord. Use clean Markdown (headers, bullet lists, compact bold metrics). "
        "Identify concrete failure patterns (digit drops, acronym spelling, code-switch slips, tag warnings, prosody/latency outliers) "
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
            "warnings": r.get("warnings"),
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
        "5. Actionable Fixes for Bulbul v4 Pro"
    )
    return await _chat_completion(
        [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=0.3,
        max_tokens=8192,
        reasoning_effort="low",
    )
