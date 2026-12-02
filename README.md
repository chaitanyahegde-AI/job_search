# Job Scout: AI job research

A personal job-search command center powered by Claude. Track applications, score every job against your resume, research companies from live web sources, find new postings, and get suggestions on what to do next.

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
cp .env.example .env   # add your ANTHROPIC_API_KEY
npm run dev            # API on :8787, UI on http://localhost:5173
```

Without an API key the app runs in **demo mode** with sample AI responses, so you can try the UI first.

Production: `npm run build && npm start`, then open http://localhost:8787.

## How it works

- **Frontend:** React + Vite (`src/`)
- **Backend:** Express + TypeScript (`server/`). Data is stored in `data/db.json` (git-ignored).
- **AI** (`server/ai.ts`): Anthropic TypeScript SDK on `claude-opus-5-5`:
  - Structured outputs (Zod) for fit analysis and suggestions
  - Server-side web search for research, discovery and the coach
  - Server-Sent Events streaming to the UI
  - Server-side refusal fallback (`fallbacks: "default"`)

Change the model with `CLAUDE_MODEL` in `.env`.
