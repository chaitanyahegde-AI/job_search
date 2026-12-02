# ShadowMe

An AI workspace for **both sides of the interview table**, running on a **free local AI engine**: no API keys, no bills, no rate limits.

- **Job seekers:** resume review (ATS score, section feedback, bullet rewrites), AI mock interviews with voice, **LeetCode & HackerRank practice picked from your resume**, job-fit analysis, application tracker, cover letters, AI coach.
- **Interviewers & recruiters:** create roles, bulk-upload resumes, AI screening with must-have evidence, tailored interview kits, live answer scoring with follow-up questions, hiring recommendation.

## Setup

1. **Install Ollama** (free) from https://ollama.com/download and start it.
2. **Download the AI model** (about 3 GB, one time):
   ```bash
   ollama pull gemma3:4b
   ```
3. **Install and run the app:**
   ```bash
   npm install
   npm run dev
   ```
4. Open http://localhost:5173

On Windows PowerShell 5, run each command on its own line (`&&` isn't supported there).

### Choosing a model

| Model | Download | Good for |
|---|---|---|
| `gemma3:4b` (default) | ~3 GB | Most laptops (8 GB+ RAM) |
| `gemma3:12b` | ~8 GB | Better answers if you have 16 GB+ RAM or a GPU |
| `llama3.2:3b` | ~2 GB | Low-memory machines |

Pull it with `ollama pull <model>` and set `OLLAMA_MODEL=<model>` in `.env`. Local models take longer than cloud ones (often 10–60 s per answer on a laptop), but you can run them as often as you like.

### Optional: live web search

"Find jobs" and "Company research" work offline. Find jobs gives you ready-made LinkedIn, Indeed and Google Jobs searches, and Company research uses the model's own knowledge. To search the live web instead, add one cloud key (`GEMINI_API_KEY`, `XAI_API_KEY` or `ANTHROPIC_API_KEY`) to `.env`. It's used only for those two features. See `.env.example`.

## Accounts

Each person signs up with a name, email and password. Everything (resume, interviews, practice, applications, roles) is private to that account, and you see nothing until you log in. Accounts are stored on your computer in `data/users.json` with scrypt-hashed passwords; you stay logged in for 30 days unless you log out.

Data from versions before accounts (`data/db.json`) isn't shown to any account. It's left on disk untouched; delete it if you don't need it.

## How it works

- **Frontend:** React, Vite and Tailwind CSS (`src/`). The landing page is at `/`, the job-seeker app at `/#/app`, the hiring app at `/#/hire`.
- **Backend:** Express and TypeScript (`server/`). Data lives in `data/db.json` on your machine (git-ignored).
- **AI** (`server/ai.ts`): prompts and JSON schemas shared by the providers in `server/providers/`:
  - `ollama.ts`: the default local engine, using structured JSON output and streaming.
  - `gemini.ts`, `grok.ts`, `claude.ts`: optional cloud engines with web search.
- **Resumes:** PDF (`unpdf`), DOCX (`mammoth`), TXT and MD are parsed on the server (`server/resume.ts`).
- **Voice interviews** use the browser's built-in speech recognition and text-to-speech (Chrome or Edge for voice answers).

AI feedback is guidance, not a guarantee. Hiring assessments are instructed to ignore protected characteristics, but a person should always make the final decision.
