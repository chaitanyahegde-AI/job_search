# Job Scout: AI job research

A personal job-search command center powered by AI: **Google Gemini** (free tier), **xAI Grok** or **Claude**. Track applications, score every job against your resume, research companies from live web sources, find new postings, and get suggestions on what to do next.

## Features

| | |
|---|---|
| **Dashboard** | Pipeline stats plus **AI suggestions**: what to do this week, stale applications to follow up, roles you're overlooking, skills to build, and ready-made search queries |
| **Pipeline** | Kanban board (saved → applied → interview → offer / rejected) with drag-and-drop |
| **Fit analysis** | 0–100 match score, strengths, gaps, missing keywords, tailored resume bullets, likely interview questions, red flags |
| **Company research** | Web-searched briefing (news, culture, interview process, pay signals, how to pitch yourself) with sources, saved to the job |
| **Cover letters** | Streamed, tone-selectable, and they use the company research when you've run it |
| **Discover** | Describe what you want; Claude searches the web for open postings and ranks them against your profile. Add any of them to the pipeline in one click |
| **AI Coach** | Chat that knows your resume and pipeline and can look up salaries and market info |

## Quick start

```bash
npm install
cp .env.example .env   # add GEMINI_API_KEY, XAI_API_KEY or ANTHROPIC_API_KEY
npm run dev            # API on :8787, UI on http://localhost:5173
```

On Windows PowerShell 5, run the commands one per line (`&&` isn't supported there), and use `copy` instead of `cp`.

Without an API key the app runs in **demo mode** with sample AI responses, so you can try the UI first.

Production: `npm run build && npm start`, then open http://localhost:8787.

## How it works

- **Frontend:** React + Vite (`src/`)
- **Backend:** Express + TypeScript (`server/`). Data is stored in `data/db.json` (git-ignored).
- **AI** (`server/ai.ts`): prompts and schemas, shared by three providers in `server/providers/`:
  - **Gemini** (`gemini.ts`): `@google/genai` with Google Search grounding and `responseJsonSchema` structured output. Job discovery runs a grounded search pass, then a structured extraction pass. Default model `gemini-3.8-flash` (set `GEMINI_MODEL` to change). Get a free key at https://aistudio.google.com/apikey.
  - **Grok** (`grok.ts`): xAI's Responses API through the `openai` SDK at `https://api.x.ai/v1`, with the server-side `web_search` tool, JSON-schema structured output and a strict function tool for job discovery. Default model `grok-4-1-fast-reasoning` (set `GROK_MODEL` to change).
  - **Claude** (`claude.ts`): Anthropic SDK on `claude-opus-5-5` (set `CLAUDE_MODEL` to change), with structured outputs, server-side web search and refusal fallback.
- Server-Sent Events stream results to the UI.

The provider is picked from whichever key is in `.env`, or explicitly with `AI_PROVIDER=gemini|grok|claude`.
