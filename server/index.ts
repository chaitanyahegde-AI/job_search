import "dotenv/config";
import express, { type Request, type Response } from "express";
import path from "node:path";
import fs from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { store, type Job } from "./store.js";
import * as ai from "./ai.js";

const app = express();
app.use(express.json({ limit: "2mb" }));

// ---------- data ----------

app.get("/api/status", (_req, res) => res.json({ demo: ai.DEMO, model: ai.MODEL }));

app.get("/api/profile", (_req, res) => res.json(store.getProfile()));
app.put("/api/profile", (req, res) => res.json(store.setProfile(req.body ?? {})));

app.get("/api/jobs", (_req, res) => res.json(store.listJobs()));
app.post("/api/jobs", (req, res) => res.status(201).json(store.addJob(req.body ?? {})));
app.patch("/api/jobs/:id", (req, res) => {
  const job = store.updateJob(req.params.id, req.body ?? {});
  job ? res.json(job) : res.status(404).json({ error: "Job not found" });
});
app.delete("/api/jobs/:id", (req, res) => {
  store.deleteJob(req.params.id) ? res.status(204).end() : res.status(404).json({ error: "Job not found" });
});

// ---------- AI: JSON endpoints ----------

function errorMessage(err: unknown): { status: number; message: string } {
  if (err instanceof ai.AIError) return { status: 422, message: err.message };
  if (err instanceof Anthropic.AuthenticationError) return { status: 401, message: "Anthropic API key is invalid or missing." };
  if (err instanceof Anthropic.RateLimitError) return { status: 429, message: "Rate limited by the Anthropic API — wait a moment and retry." };
  if (err instanceof Anthropic.BadRequestError) return { status: 400, message: `Request rejected: ${err.message}` };
  if (err instanceof Anthropic.APIError) return { status: 502, message: `Anthropic API error (${err.status ?? "network"}): ${err.message}` };
  console.error(err);
  return { status: 500, message: "Something went wrong." };
}

function requireJob(req: Request, res: Response): Job | undefined {
  const job = store.getJob(String(req.params.id));
  if (!job) res.status(404).json({ error: "Job not found" });
  return job;
}

app.post("/api/ai/analyze/:id", async (req, res) => {
  const job = requireJob(req, res);
  if (!job) return;
  try {
    const analysis = await ai.analyzeJob(store.getProfile(), job);
    res.json(store.updateJob(job.id, { analysis }));
  } catch (err) {
    const e = errorMessage(err);
    res.status(e.status).json({ error: e.message });
  }
});

app.post("/api/ai/suggestions", async (_req, res) => {
  try {
    res.json(await ai.suggest(store.getProfile(), store.listJobs()));
  } catch (err) {
    const e = errorMessage(err);
    res.status(e.status).json({ error: e.message });
  }
});

// ---------- AI: streaming endpoints (Server-Sent Events) ----------

function sse(res: Response, run: (emit: ai.Emit) => Promise<void>) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  const emit: ai.Emit = (e) => res.write(`data: ${JSON.stringify(e)}\n\n`);
  run(emit)
    .catch((err) => emit({ type: "error", message: errorMessage(err).message }))
    .finally(() => {
      emit({ type: "done" });
      res.end();
    });
}

/** Wraps an emitter to also accumulate text and sources. */
function collector(emit: ai.Emit) {
  let text = "";
  const sources = new Map<string, string>();
  const wrapped: ai.Emit = (e) => {
    if (e.type === "text") text += e.text;
    if (e.type === "source") sources.set(e.url, e.title);
    emit(e);
  };
  return { emit: wrapped, text: () => text, sources: () => [...sources].map(([url, title]) => ({ url, title })) };
}

app.post("/api/ai/research", (req, res) => {
  const { company, role, focus, jobId } = req.body ?? {};
  if (!company) return res.status(400).json({ error: "company is required" });
  sse(res, async (emit) => {
    const c = collector(emit);
    await ai.researchCompany(store.getProfile(), { company, role, focus }, c.emit);
    if (jobId && store.getJob(jobId) && c.text()) {
      store.updateJob(jobId, { research: { markdown: c.text(), sources: c.sources(), at: new Date().toISOString() } });
    }
  });
});

app.post("/api/ai/discover", (req, res) => {
  sse(res, (emit) => ai.discoverJobs(store.getProfile(), String(req.body?.query ?? ""), emit));
});

app.post("/api/ai/cover-letter/:id", (req, res) => {
  const job = requireJob(req, res);
  if (!job) return;
  sse(res, async (emit) => {
    const c = collector(emit);
    await ai.coverLetter(store.getProfile(), job, String(req.body?.tone ?? ""), c.emit);
    if (c.text()) store.updateJob(job.id, { coverLetter: c.text() });
  });
});

app.post("/api/ai/chat", (req, res) => {
  const history = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const clean = history
    .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-30);
  if (!clean.length || clean.at(-1).role !== "user") return res.status(400).json({ error: "Last message must be from the user" });
  sse(res, (emit) => ai.chat(store.getProfile(), store.listJobs(), clean, emit));
});

// ---------- static frontend (production) ----------

const dist = path.resolve("dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

const port = Number(process.env.PORT ?? 8787);
app.listen(port, () => {
  console.log(`Job research API on http://localhost:${port}  (model: ${ai.MODEL}${ai.DEMO ? ", DEMO MODE — set ANTHROPIC_API_KEY for live AI" : ""})`);
});
