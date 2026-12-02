import "dotenv/config";
import express, { type Request, type Response } from "express";
import path from "node:path";
import fs from "node:fs";
import { store, type InterviewSetup, type Job } from "./store.js";
import * as ai from "./ai.js";
import { extractResumeText } from "./resume.js";

const app = express();
app.use(express.json({ limit: "4mb" }));

// ---------- helpers ----------

function errorMessage(err: unknown): { status: number; message: string } {
  if (err instanceof ai.AIError) return { status: err.status, message: err.message };
  const known = ai.providerErrorMessage(err);
  if (known) return known;
  console.error(err);
  return { status: 500, message: "Something went wrong." };
}

/** Wraps an async JSON handler with consistent error responses. */
const handle = (fn: (req: Request, res: Response) => Promise<unknown>) => async (req: Request, res: Response) => {
  try {
    const out = await fn(req, res);
    if (!res.headersSent) res.json(out);
  } catch (err) {
    const e = errorMessage(err);
    if (!res.headersSent) res.status(e.status).json({ error: e.message });
  }
};

function notFound(res: Response, what: string) {
  res.status(404).json({ error: `${what} not found` });
}

function sse(res: Response, run: (emit: ai.Emit) => Promise<void>) {
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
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

// ---------- status ----------

app.get(
  "/api/status",
  handle(async () => ({ ...ai.engine, health: await ai.engineHealth() })),
);

// ---------- resume upload ----------

app.post(
  "/api/resume/parse",
  express.raw({ type: "application/octet-stream", limit: "10mb" }),
  handle(async (req) => {
    const name = decodeURIComponent(String(req.headers["x-filename"] ?? "resume"));
    return { text: await extractResumeText(name, req.body as Buffer) };
  }),
);

// ---------- candidate: profile, jobs ----------

app.get("/api/profile", (_req, res) => res.json(store.getProfile()));
app.put("/api/profile", (req, res) => res.json(store.setProfile(req.body ?? {})));

app.get("/api/jobs", (_req, res) => res.json(store.listJobs()));
app.post("/api/jobs", (req, res) => res.status(201).json(store.addJob(req.body ?? {})));
app.patch("/api/jobs/:id", (req, res) => {
  const job = store.updateJob(req.params.id, req.body ?? {});
  job ? res.json(job) : notFound(res, "Job");
});
app.delete("/api/jobs/:id", (req, res) => {
  store.deleteJob(req.params.id) ? res.status(204).end() : notFound(res, "Job");
});

function requireJob(req: Request, res: Response): Job | undefined {
  const job = store.getJob(String(req.params.id));
  if (!job) notFound(res, "Job");
  return job;
}

app.post(
  "/api/ai/analyze/:id",
  handle(async (req, res) => {
    const job = requireJob(req, res);
    if (!job) return;
    return store.updateJob(job.id, { analysis: await ai.analyzeJob(store.getProfile(), job) });
  }),
);

app.post(
  "/api/ai/suggestions",
  handle(() => ai.suggest(store.getProfile(), store.listJobs(), store.listInterviews())),
);

app.get("/api/resume/review", (_req, res) => res.json(store.getResumeReview() ?? null));
app.post(
  "/api/ai/resume-review",
  handle(async () => store.setResumeReview(await ai.reviewResume(store.getProfile()))),
);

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

// ---------- candidate: AI mock interviews ----------

const TYPES = ["behavioral", "technical", "mixed", "hr"] as const;
const LEVELS = ["intern", "junior", "mid", "senior"] as const;

app.get("/api/interviews", (_req, res) => res.json(store.listInterviews()));
app.post("/api/interviews", (req, res) => {
  const b = req.body ?? {};
  if (!String(b.role ?? "").trim()) return res.status(400).json({ error: "Role is required" });
  const setup: InterviewSetup = {
    role: String(b.role).trim(),
    company: String(b.company ?? "").trim(),
    type: TYPES.includes(b.type) ? b.type : "mixed",
    level: LEVELS.includes(b.level) ? b.level : "junior",
    questions: Math.min(10, Math.max(1, Number(b.questions) || 5)),
    ...(b.jobId && { jobId: String(b.jobId) }),
  };
  res.status(201).json(store.saveInterview({ setup, transcript: [] }));
});
app.get("/api/interviews/:id", (req, res) => {
  const s = store.getInterview(req.params.id);
  s ? res.json(s) : notFound(res, "Interview");
});
app.delete("/api/interviews/:id", (req, res) => {
  store.deleteInterview(req.params.id);
  res.status(204).end();
});

/** Records the candidate's answer (if any) and streams the interviewer's next message. */
app.post("/api/ai/interview/:id/turn", (req, res) => {
  const session = store.getInterview(req.params.id);
  if (!session) return notFound(res, "Interview");
  if (session.report) return res.status(400).json({ error: "This interview is already finished." });
  const answer = String(req.body?.answer ?? "").trim();
  const last = session.transcript.at(-1);
  if (last?.role === "interviewer" && !answer) return res.status(400).json({ error: "Type or say your answer first." });

  if (answer) session.transcript.push({ role: "candidate", content: answer });
  store.saveInterview(session);
  sse(res, async (emit) => {
    try {
      const { text, done } = await ai.interviewTurn(store.getProfile(), session, emit);
      if (text) session.transcript.push({ role: "interviewer", content: text });
      store.saveInterview(session);
      emit({ type: "result", data: { done } });
    } catch (err) {
      // Let the candidate retry the same answer instead of losing it.
      if (answer) session.transcript.pop();
      store.saveInterview(session);
      throw err;
    }
  });
});

app.post(
  "/api/ai/interview/:id/evaluate",
  handle(async (req, res) => {
    const session = store.getInterview(String(req.params.id));
    if (!session) return notFound(res, "Interview");
    session.report = await ai.evaluateInterview(store.getProfile(), session);
    return store.saveInterview(session);
  }),
);

// ---------- interviewer: roles & candidates ----------

app.get("/api/roles", (_req, res) => res.json(store.listRoles()));
app.post("/api/roles", (req, res) => res.status(201).json(store.addRole(req.body ?? {})));
app.patch("/api/roles/:id", (req, res) => {
  const r = store.updateRole(req.params.id, req.body ?? {});
  r ? res.json(r) : notFound(res, "Role");
});
app.delete("/api/roles/:id", (req, res) => {
  store.deleteRole(req.params.id);
  res.status(204).end();
});

app.post("/api/roles/:id/candidates", (req, res) => {
  const c = store.addCandidate(req.params.id, req.body ?? {});
  c ? res.status(201).json(c) : notFound(res, "Role");
});
app.patch("/api/roles/:id/candidates/:cid", (req, res) => {
  const { stage, name, email, resume } = req.body ?? {};
  const c = store.updateCandidate(req.params.id, req.params.cid, Object.fromEntries(Object.entries({ stage, name, email, resume }).filter(([, v]) => v !== undefined)));
  c ? res.json(c) : notFound(res, "Candidate");
});
app.delete("/api/roles/:id/candidates/:cid", (req, res) => {
  store.deleteCandidate(req.params.id, req.params.cid);
  res.status(204).end();
});

function requireCandidate(req: Request, res: Response) {
  const { role, cand } = store.getCandidate(String(req.params.id), String(req.params.cid));
  if (!role || !cand) {
    notFound(res, "Candidate");
    return undefined;
  }
  return { role, cand };
}

app.post(
  "/api/ai/screen/:id/:cid",
  handle(async (req, res) => {
    const rc = requireCandidate(req, res);
    if (!rc) return;
    const screening = await ai.screenCandidate(rc.role, rc.cand);
    return store.updateCandidate(rc.role.id, rc.cand.id, { screening, ...(rc.cand.stage === "new" && { stage: "screened" as const }) });
  }),
);

app.post(
  "/api/ai/kit/:id/:cid",
  handle(async (req, res) => {
    const rc = requireCandidate(req, res);
    if (!rc) return;
    return store.updateCandidate(rc.role.id, rc.cand.id, { kit: await ai.interviewKit(rc.role, rc.cand) });
  }),
);

app.post(
  "/api/ai/score/:id/:cid",
  handle(async (req, res) => {
    const rc = requireCandidate(req, res);
    if (!rc) return;
    const scored = await ai.scoreAnswer(rc.role, rc.cand, String(req.body?.question ?? ""), String(req.body?.notes ?? ""));
    return store.updateCandidate(rc.role.id, rc.cand.id, { answers: [...rc.cand.answers, scored] });
  }),
);

app.delete("/api/roles/:id/candidates/:cid/answers/:idx", (req, res) => {
  const { cand } = store.getCandidate(req.params.id, req.params.cid);
  if (!cand) return notFound(res, "Candidate");
  const answers = cand.answers.filter((_, i) => i !== Number(req.params.idx));
  res.json(store.updateCandidate(req.params.id, req.params.cid, { answers }));
});

app.post(
  "/api/ai/decision/:id/:cid",
  handle(async (req, res) => {
    const rc = requireCandidate(req, res);
    if (!rc) return;
    const decision = { ...(await ai.hiringDecision(rc.role, rc.cand)), decidedAt: new Date().toISOString() };
    return store.updateCandidate(rc.role.id, rc.cand.id, { decision });
  }),
);

// ---------- static frontend (production) ----------

const dist = path.resolve("dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

const port = Number(process.env.PORT ?? 8787);
app.listen(port, async () => {
  const web = ai.engine.webProvider ? `, web search via ${ai.engine.webProvider}` : ", no web search (add a cloud key for it)";
  console.log(`ShadowMe API on http://localhost:${port}  (AI: ${ai.engine.provider} / ${ai.engine.model}${web})`);
  const h = await ai.engineHealth();
  if (!h.ok) console.warn(`  ⚠ ${h.message}`);
});
