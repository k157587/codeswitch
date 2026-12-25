# CodeSwitch Bench

Automated QA and stress-test dashboard for **Sarvam AI's Bulbul v4 Pro TTS** model.

Evaluates Indian TTS prompts across OTP & Banking, UPI & Acronyms, Hinglish Code-Switch, Medical Prescriptions, and Numbers & Dates using round-trip **Saaras v4 STT**, computes WER, CER, Exact Digit Retention %, wall-clock latency, and inline word-level diffs, and uses **Sarvam-105B** to generate new adversarial test cases and Discord-ready Markdown QA reports.

## Sarvam AI Products & APIs Used

All API calls are implemented in [`backend/sarvam_client.py`](backend/sarvam_client.py) using the `api-subscription-key` header (`SARVAM_API_KEY`) against `SARVAM_BASE_URL` (default `https://api.sarvam.ai`).

| Sarvam Product | Model (Env Override) | API Endpoint | Usage |
| --- | --- | --- | --- |
| **Bulbul TTS** | `bulbul:v4-flash` (`TTS_MODEL`, e.g. `bulbul:v4-pro`) | `POST /text-to-speech` | Synthesizes WAV audio from test prompts and measures wall-clock latency during benchmark runs (`POST /api/runs`). |
| **Saaras STT** | `saaras:v4` (`STT_MODEL`) | `POST /speech-to-text` | Transcribes generated WAV audio back to text (default mode: `codemix`) for round-trip WER, CER, and digit-retention scoring. |
| **Sarvam-105B (LLM)** | `sarvam-105b` (`LLM_MODEL`) | `POST /v1/chat/completions` | Generates new adversarial TTS test prompts (`POST /api/test-suite/generate`) and Discord-ready Markdown QA reports (`POST /api/runs/{run_id}/report`). |

## Architecture

- **Backend (`backend/`)**: Python FastAPI, `httpx`, `python-dotenv`, SQLite persistence (`backend/codeswitch.db`), WAV audio saved to `backend/audio/`.
- **Frontend (`frontend/`)**: React + Vite + Tailwind CSS + Recharts + Lucide icons.

## Quick Start

### 1. Environment Variables

Copy `.env.example` to `.env` and add your Sarvam API key:

```bash
cp .env.example .env
```

```env
SARVAM_API_KEY=your_sarvam_api_key_here
TTS_MODEL=bulbul:v4-flash   # swap to bulbul:v4-pro anytime
STT_MODEL=saaras:v4
LLM_MODEL=sarvam-105b
```

### 2. Backend (FastAPI)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

### 3. Frontend (React + Vite)

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in your browser. Vite proxies `/api` and `/audio` requests to `http://127.0.0.1:8000`.
