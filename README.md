<div align="center">

# CodeSwitch Bench

**Automated Stress-Testing & Round-Trip QA Harness for Sarvam's Latest TTS Model**

Turn subjective *"sounds good"* listening into reproducible engineering metrics — **WER**, **CER**, **Exact Digit Retention %**, **Word-Level Diffs**, **Wall-Clock Latency**, and **AI-Generated Discord QA Reports**.

[![Live Frontend](https://img.shields.io/badge/Live_App-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://codeswitch-murex.vercel.app)
[![Backend API](https://img.shields.io/badge/API-FastAPI_on_Render-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://codeswitch-4y06.onrender.com/api/health)
[![Sarvam Track](https://img.shields.io/badge/Track-Beta_Testers-10B981?style=for-the-badge)](#hackathon-context--team)
[![Sarvam Products](https://img.shields.io/badge/Sarvam_Products-3%2F3_(Max)-6366F1?style=for-the-badge)](#sarvam-ai-products-used)

**[Live Demo](https://codeswitch-murex.vercel.app)** · **[API Health Check](https://codeswitch-4y06.onrender.com/api/health)** · **[How It Works](#how-it-works-step-by-step)** · **[Quick Start](#local-quick-start)**

</div>

---

## Hero Preview

![CodeSwitch Bench Dashboard — KPI Strip, Run Controls, and Voice Comparison Chart](docs/assets/dashboard-controls.jpg)

> **Demo Video:** *[Placeholder — Add your YouTube / Loom / X demo video link or thumbnail here once recorded]*

---

## Why CodeSwitch Bench? (The Problem)

Standard TTS demos only read clean, well-formatted paragraphs. In **real Indian production apps** (fintech, UPI payments, logistics, healthcare, customer recovery), TTS models break on messy, high-stakes edges:

| Production Failure Mode | Real Input Example | What Actually Goes Wrong in TTS |
| :--- | :--- | :--- |
| **Structured Tokens & Leading Zeros** | `OTP 007419`, `Rs. 14,850.75`, `4 0 9 2 8 1` | Leading zeros get dropped, spaced OTPs get grouped as giant numbers, or decimals expand inconsistently. |
| **UPI Handles, IFSC & Acronyms** | `rahul.sharma92@okhdfcbank`, `SBIN0004128`, `GSTIN`, `NACH` | `0` vs `O` confusion, punctuation swallowed, acronyms read letter-by-letter in the wrong script (e.g., `+ओ +टी +पी`). |
| **Hinglish Code-Switching** | `Yaar, flight delay ho gayi hai, gate 4A se 12B kar diya hai` | Mid-sentence Roman Hindi ↔ English transitions cause accent slips, flat prosody, and garbled nouns. |
| **Medical Prescriptions** | `Tab. Azithromycin 500mg OD`, `BP 142/88 mmHg`, `1-0-1` | Clinical abbreviations (`OD`, `BD`, `TDS`, `SOS`), ratios, and dosage patterns get mispronounced. |
| **No Automated QA Loop** | Beta testers listening manually | Subjective feedback is hard to reproduce, compare across voices/models, or hand off to engineers. |

**CodeSwitch Bench** closes that loop automatically: **Generate → Synthesize → Transcribe Back → Diff & Score → Human Rate → Export Discord Report**.

---

## How It Works (Step-by-Step)

```mermaid
flowchart LR
    A["1. Test Suite<br/>(Curated + Sarvam 105B)"] --> B["2. Sarvam's Latest TTS Model<br/>(Preview / Baseline A/B)"]
    B -->|"WAV audio + latency + warnings"| C["3. Saaras v4 STT<br/>(codemix / verbatim)"]
    C -->|"Round-trip transcript"| D["4. Metrics Engine<br/>(WER · CER · Digit LCS · Diff)"]
    D --> E["5. Human QA<br/>(1-5 MOS + Failure Tags)"]
    E --> F["6. Sarvam 105B Analyst<br/>(Discord Markdown / JSON)"]
```

1. **Pick or Generate Adversarial Prompts**
   Start with **25 pre-loaded prompts** across 5 Indian edge-case categories, add custom prompts with inline **emotion/sound tags** (enforcing the 500-char limit), or click **Generate 5 Adversarial Cases** to have `sarvam-105b` synthesize new hard prompts in strict JSON.
2. **Configure Your Benchmark Run**
   Toggle between **Sarvam's latest TTS model** and the **fast baseline TTS model** for A/B testing, pick up to **3 speaker IDs** (with one-click presets), choose **`saaras:v4` STT mode** (`codemix` or `verbatim`), set sample rate (`8000`–`48000` Hz), optional pronunciation `dict_id`, and prosody controls.
3. **Synthesize Audio & Measure Latency (TTS)**
   For every `(prompt × speaker)` pair, the backend calls the official `sarvamai` SDK (`timeout=90`), saves the `.wav` file to `backend/audio/`, records exact **wall-clock TTS latency (ms)**, and captures any API **`warnings` array** (e.g., misspelled or auto-adjusted tags).
4. **Round-Trip Transcription & Automated Scoring (`Saaras` + Metrics Engine)**
   Each generated `.wav` clip is fed straight back into **`saaras:v4` STT** (`POST /speech-to-text`). Our metrics engine computes **WER**, **CER**, **Exact Digit Retention %** (via LCS over extracted digits), and a **color-coded word-level DP alignment diff**.
5. **Human Triage & AI QA Report Export (`Sarvam 105B`)**
   Listen to inline audio right inside the table, assign **1–5 star MOS ratings**, click failure-tag pills (`Dropped Digit`, `Wrong Pronunciation`, `Bad Prosody`, `Accent Slip`), and generate a **Discord-ready Markdown report** (or raw **JSON export**) clustered by root cause.

---

## Sarvam AI Products Used

CodeSwitch Bench integrates **3/3 Sarvam AI product lines** (implemented in [`backend/sarvam_client.py`](backend/sarvam_client.py)):

| Sarvam Product | Model (Env Override) | Integration / Endpoint | Role in CodeSwitch Bench |
| :--- | :--- | :--- | :--- |
| **Sarvam TTS** | Sarvam's latest TTS model (`TTS_MODEL`) | `sarvamai==0.1.54a1` SDK (`text_to_speech.convert`, `timeout=90`) | Multi-voice `.wav` synthesis, wall-clock latency benchmarking, emotion/sound tag testing, and `warnings` capture. |
| **Saaras STT** | `saaras:v4` (`STT_MODEL`) | `POST /speech-to-text` (multipart `.wav`) | Round-trip transcription (`codemix` default or `verbatim` / `transcribe` / `translit`) for automated error detection. |
| **Sarvam 105B (LLM)** | `sarvam-105b` (`LLM_MODEL`) | `POST /v1/chat/completions` (`reasoning_effort="low"`) | On-demand adversarial test-case generation (strict JSON) and root-cause QA report summarization (Discord Markdown). |

> *Per beta-tester guidelines, the exact early-access TTS model identifier is configured via the `TTS_MODEL` environment variable and omitted from public documentation.*

---

## Feature Walkthrough (With Screenshots)

### 1. Run Controls, KPI Strip & Voice Comparison Chart
![Run Controls and KPI Strip](docs/assets/dashboard-controls.jpg)

- **Top KPI Strip:** Instant snapshot of **AVG WER** (plus Avg CER subtitle), **AVG LATENCY (ms)**, **DIGIT ACCURACY (%)**, and **TESTS RUN**.
- **A/B Model Toggle:** Switch between **Sarvam's latest TTS model** and the **fast baseline TTS model** (or enter any TTS model override).
- **Saaras v4 STT Mode:** Toggle between `codemix` (best for Hinglish/mixed scripts) and `verbatim`.
- **Model-Aware Controls:**
  - Explicit **Speaker IDs** (1–3 per run) with one-click presets (`shubh_enhi_banking`, `simran_enhi_banking_expressive`, `aparna_en_companion`, `ishita_hi_banking`, `dev_en_conversational`, `ashok_hi_news`, `roopa_hi_recovery`).
  - **Speech Sample Rate** selector (`8000`, `16000`, `22050`, `24000`, `32000`, `44100`, `48000` Hz) and optional **Pronunciation Dictionary ID (`dict_id`)**.
  - **Loudness slider** (`0.1`–`2.5`, default `1.0`). When Sarvam's latest TTS model is active, **`temperature`, `pace`, and `pitch` are intentionally bypassed** (with a `tags` hint on the UI) because it uses inline tags instead of temperature. When testing the baseline model, those sliders re-enable automatically for fair A/B runs.
- **Voice Comparison Chart (Recharts):** Dual-axis bar chart comparing **Avg WER (%)** vs. **Avg Latency (ms)** per speaker (lower is better on both axes).

![Voice Comparison Chart — Avg WER vs. Avg Latency](docs/assets/voice-comparison.jpg)

---

### 2. Interactive QA Results Table & Inline Word-Level Diff
![Interactive QA Results Table with Word-Level Diff](docs/assets/qa-results-diff.jpg)

Every synthesized `(prompt × speaker)` row gives you:
- **Search & Filter:** Filter instantly by text/transcript search, speaker voice, or category.
- **Color-Coded Inline Diff:**
  - 🟩 **Green (`match`)** — Word matched the normalized reference.
  - 🟥 **Red (`substituted`)** — Word was misread or transcribed differently (e.g., digits written out in words or acronyms transliterated into Devanagari).
  - 🟨 **Amber (`+inserted`)** — Extra token inserted by TTS/STT normalization (e.g., `14,850.75` expanded to `+fourteen +thousand ... +fifty`).
  - **Missing** — Reference word dropped completely.
- **Inline Audio Player & Metrics Badges:** Play the generated `.wav` clip directly in the browser alongside color-coded `WER %`, `DIG %`, `latency (ms)`, and any API **`warnings`** badges.
- **Human Evaluation Loop:** Click **1–5 MOS stars** and toggle failure-tag pills (`Dropped Digit`, `Wrong Pronunciation`, `Bad Prosody`, `Accent Slip`). Updates persist immediately in SQLite via `PATCH /api/results/{result_id}`.

---

### 3. Test Suite Manager & Inline Tag Injector
![Test Suite Manager Drawer](docs/assets/test-suite-manager.jpg)

- **Generate 5 Adversarial Cases (`Sarvam 105B`):** Pick a category and BCP-47 language code (`en-IN`, `hi-IN`, etc.) to generate 5 new trap-heavy prompts in strict JSON and append them to `backend/test_suite.json`.
- **Add Custom Prompt + Live 500-Char Counter:** Enforces the **500-character limit (including tags)** right in the UI and backend.
- **One-Click Tag Injector Toolbar:** Quickly insert emotion and sound tags directly into custom prompts:
  - Quick-insert buttons in UI: `<happy>`, `<sad>`, `<whisper>`, `<LUST>`, `[LAUGH]`, `[CRY]`, `[SIGH]`, `[COUGH]`
  - Additional supported tags (type directly in prompt): `<fear>`, `<angry>` (and optional closing tags like `</happy>` for emotion tags; sound tags in `[...]` are never closed).
- **Browse & Delete:** Inspect or remove any prompt across all categories.

---

### 4. AI QA Report & Discord / JSON Export
![Export and AI QA Report Modal](docs/assets/ai-qa-report.jpg)

- **One-Click Analysis (`Sarvam 105B`):** Automatically gathers all flagged rows from the selected run (`error`, `warnings`, `WER >= 15%`, `digit_retention < 100%`, failure tags, or `MOS <= 3`) and produces a structured, Discord-ready Markdown report with:
  1. Run Summary
  2. Top Failure Patterns
  3. Voice-by-Voice Notes
  4. Worst Offenders (with short quotes)
  5. Actionable Fixes for Sarvam's Latest TTS Model
- **Copy Markdown:** One click to paste directly into the Sarvam Discord feedback channel.
- **Download JSON:** Export the complete run metadata, per-row metrics, diffs, warnings, MOS ratings, and failure tags for reproducible tracking.

---

## Real Insight From Our Baseline Run

> The screenshots above come from a **40-test baseline run (`run-cb4def77`)** comparing two voices (`shubh_enhi_ads` vs `kavya_hi_conversational`) with `saaras:v4` (`codemix` mode):
> - **Avg WER:** `47.15%` | **Avg CER:** `40.28%` | **Digit Accuracy:** `71.3%` | **Avg Latency:** `2707 ms`
> - **Key takeaway visible right in the diff:** On `otp-01`, `Rs. 14,850.75` and spaced `4 0 9 2 8 1` get verbally expanded (`fourteen thousand ... four zero nine two eight one`), driving raw word-level WER up to `64%` and `DIG 0%`. On `otp-02`, **`kavya_hi_conversational`** triggered transliteration of English acronyms (`+एस +बी +आई`, `+ओ +टी +पी`) giving `WER 40%`, while **`shubh_enhi_ads`** preserved Latin acronyms for a much cleaner **`WER 13.33%`** and **`100%` digit retention**!
>
> *Note: Full head-to-head comparison numbers against Sarvam's latest TTS model will be added as early-access benchmarking completes.*

---

## Curated Adversarial Test Suite (25 Prompts · 5 Categories)

Loaded from [`backend/test_suite.json`](backend/test_suite.json) (20 hand-curated + 5 AI-generated via `sarvam-105b`):

| Category | Count | Sample Stress Test |
| :--- | :---: | :--- |
| **OTP & Banking** | 9 | `Your HDFC Bank OTP for transaction of Rs. 14,850.75 is 4 0 9 2 8 1. Do not share this code with anyone.` |
| **UPI & Acronyms** | 4 | `GSTIN 29ABCDE1234F1Z5 verified. IMPS, RTGS, and NACH mandates are now active on your MSME account.` |
| **Hinglish Code-Switch** | 4 | `Yaar, flight delay ho gayi hai, boarding gate 4A se change karke 12B kar diya hai, please jaldi aa jao.` |
| **Medical Prescriptions** | 4 | `Rx: Amoxyclav 625mg 1-0-1 for 5 days, Syp. Ambroxol 10ml SOS for cough, and review with ENT specialist.` |
| **Numbers & Dates** | 4 | `The policy matures on 09/03/2028 with a payout of Rs. 12,45,678.50 at an interest rate of 7.15% p.a.` |

---

## Understanding the Metrics

All scoring logic lives in [`backend/metrics.py`](backend/metrics.py):

- **Text Normalization:** Unicode NFC + lowercase + `₹` → `rs` + punctuation stripped while preserving Indic Unicode blocks (`Devanagari`, `Bengali`, `Gurmukhi`, `Gujarati`, `Odia`, `Tamil`, `Telugu`, `Kannada`, `Malayalam`) and digits.
- **WER (Word Error Rate %):** Word-level Levenshtein distance divided by reference word count × 100. Lower is better.
- **CER (Character Error Rate %):** Space-stripped character-level Levenshtein distance divided by reference character count × 100. Lower is better.
- **Exact Digit Retention (%):** Longest Common Subsequence (LCS) match rate across extracted ASCII digits (`\d`). Higher is better (`100%` = zero dropped/reordered digits).
- **TTS Latency (ms):** Wall-clock time around the `client.text_to_speech.convert(...)` call using `time.perf_counter()`.
- **MOS Rating (1–5):** Manual human listening score for naturalness and clarity.

---

## Preview TTS Integration Highlights

CodeSwitch Bench is engineered around the early-access preview requirements for **Sarvam's latest TTS model**:

- **SDK Version:** `sarvamai==0.1.54a1` (pinned in [`backend/requirements.txt`](backend/requirements.txt)).
- **Client Timeout:** `timeout=90` seconds (prevents premature timeouts on longer synthesis calls).
- **Character Limit:** Strict **500-character max per request (including tags)**, validated both in the UI and before launching runs in `backend/main.py`.
- **Warnings Array:** Captures and stores `response.warnings` per row so misspelled or auto-adjusted tags surface visibly in the QA results table and AI report.
- **Parameter Handling:** `temperature`, `pace`, and `pitch` are omitted for the preview model (use emotion/sound tags instead); they remain active for baseline A/B comparisons.
- **Speaker Compatibility:** Always passes an explicit `speaker` ID (defaulting to supported presets like `shubh_enhi_banking` and `simran_enhi_banking_expressive`).

---

## Tech Stack & Project Structure

- **Backend:** Python 3, FastAPI, `sarvamai==0.1.54a1`, `httpx`, `python-dotenv`, Pydantic v2, SQLite (`backend/codeswitch.db`), static WAV serving (`/audio`).
- **Frontend:** React, Vite, Tailwind CSS, Recharts, Lucide icons.
- **Hosting:** Render (Backend) + Vercel (Frontend).

```text
codeswitch/
├── backend/
│   ├── main.py              # FastAPI app, REST endpoints, CORS, /audio static mount
│   ├── sarvam_client.py     # Sarvam TTS SDK client, Saaras v4 STT, Sarvam-105B LLM
│   ├── metrics.py           # WER, CER, Digit Retention (LCS), DP word-level diff
│   ├── database.py          # SQLite persistence (runs, results, MOS/tags, reports)
│   ├── test_suite.json      # 25 curated + AI-generated adversarial prompts
│   ├── requirements.txt     # Pinned deps incl. sarvamai==0.1.54a1
│   └── audio/               # Generated .wav clips served at /audio/<filename>
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Main dashboard state & layout
│   │   ├── api.js           # Backend fetch wrapper (VITE_API_URL or Vite proxy)
│   │   └── components/
│   │       ├── Header.jsx          # Model badge, API status, run switcher, modals
│   │       ├── KpiStrip.jsx        # Avg WER/CER, Latency, Digit Accuracy, Total Tests
│   │       ├── RunControls.jsx     # A/B model toggle, STT mode, speaker presets, sliders
│   │       ├── VoiceChart.jsx      # Recharts dual-axis WER vs Latency bar chart
│   │       ├── ResultsTable.jsx    # Inline audio, diffs, warnings, MOS & failure tags
│   │       ├── DiffText.jsx        # Color-coded token diff renderer
│   │       ├── TestSuiteDrawer.jsx # Sarvam 105B generator + 500-char Tag Injector
│   │       └── ExportModal.jsx     # Sarvam 105B Discord Markdown & JSON exporter
│   └── .env.example
├── docs/assets/             # Dashboard screenshots referenced in this README
└── .env.example
```

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check & active model/SDK config summary. |
| `GET` | `/api/test-suite` | List test prompts (optional `?category=` filter). |
| `POST` | `/api/test-suite/prompts` | Add a custom prompt (max 500 chars). |
| `DELETE` | `/api/test-suite/prompts/{prompt_id}` | Delete a prompt from the suite. |
| `POST` | `/api/test-suite/generate` | Generate new adversarial prompts via `sarvam-105b`. |
| `POST` | `/api/runs` | Execute a benchmark run (TTS → STT → Metrics → SQLite). |
| `GET` | `/api/runs` | List all past benchmark runs. |
| `GET` | `/api/runs/{run_id}` | Fetch a run and all its per-row results. |
| `DELETE` | `/api/runs/{run_id}` | Delete a run and its generated `.wav` files. |
| `PATCH` | `/api/results/{result_id}` | Save human MOS rating (`1–5`) and failure tags. |
| `POST` | `/api/runs/{run_id}/report` | Generate a Discord-ready Markdown QA report via `sarvam-105b`. |
| `GET` | `/api/runs/{run_id}/export` | Export full run data as JSON. |

---

## Local Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- A Sarvam AI API subscription key

### 1. Configure Environment Variables

Copy `.env.example` to `.env` at the repo root and set your own API key and model ID:

```bash
cp .env.example .env
```

```env
SARVAM_API_KEY=your_sarvam_api_key_here
TTS_MODEL=your_tts_model_id   # set to Sarvam's latest TTS model or baseline for A/B tests
STT_MODEL=saaras:v4
LLM_MODEL=sarvam-105b
SARVAM_BASE_URL=https://api.sarvam.ai
```

### 2. Start the Backend (FastAPI)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

Verify it is running at `http://127.0.0.1:8000/api/health`.

### 3. Start the Frontend (React + Vite)

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. When `VITE_API_URL` is unset locally, Vite proxies `/api` and `/audio` requests to `http://127.0.0.1:8000`.

---

## Deployment

| Layer | Platform | Live URL | Required Env Vars |
| :--- | :--- | :--- | :--- |
| **Backend** | Render (Python Web Service, `$PORT`) | [codeswitch-4y06.onrender.com](https://codeswitch-4y06.onrender.com) | `SARVAM_API_KEY`, `TTS_MODEL`, `STT_MODEL=saaras:v4`, `LLM_MODEL=sarvam-105b` |
| **Frontend** | Vercel (Vite) | [codeswitch-murex.vercel.app](https://codeswitch-murex.vercel.app) | `VITE_API_URL=https://codeswitch-4y06.onrender.com` |

> **Tip:** Make sure `VITE_API_URL` is set in Vercel project settings and trigger a redeploy whenever the backend URL changes. On Render, ensure `SARVAM_API_KEY` is configured so the header badge reads **`API Ready`** instead of `API Key Missing`.

---

## Hackathon Context & Team

- **Event:** Sarvam AI Year-End Hackathon (Dec 25–30, 2026)
- **Track:** Beta Testers (Special Track · **Sarvam's Latest TTS Model**)
- **Team:** `jaihanuman` — **Krishna Sharma** ([@krishnasharma3128](https://x.com/krishnasharma3128))
- **Sarvam Products Integrated:** `3 / 3` (TTS, `Saaras`, `Sarvam 105B`)

### Roadmap (Days 2–5)
- [ ] Run full head-to-head benchmarks on **Sarvam's latest TTS model** vs. the baseline model and add comparison tables here.
- [ ] Record and embed the end-to-end **Demo Video** showcasing live tag injection, audio playback, diffs, and Discord report export.
- [ ] Add multi-run side-by-side comparison view and CSV export.
- [ ] Submit final **Discord QA Feedback Report** and official **Product Feedback Form** to the Sarvam team.

---

<div align="center">
  Built with ❤️ for the <b>Sarvam AI Year-End Hackathon</b> · Powered by <b>Sarvam's Latest TTS Model</b>, <b>Saaras v4</b> & <b>Sarvam 105B</b>
</div>
