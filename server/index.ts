import "dotenv/config";
import express, { type Request, type Response } from "express";
import path from "node:path";
import fs from "node:fs";
import { auth, AuthError, SESSION_DAYS, userStore, type InterviewSetup, type Job, type User, type UserStore } from "./store.js";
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

// ---------- accounts ----------

const COOKIE = "sm_session";

function sessionToken(req: Request): string | undefined {
  const raw = req.headers.cookie ?? "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

function setSession(res: Response, token: string | null) {
  const base = `${COOKIE}=${token ?? ""}; Path=/; HttpOnly; SameSite=Lax`;
  res.setHeader("Set-Cookie", token ? `${base}; Max-Age=${SESSION_DAYS * 86400}` : `${base}; Max-Age=0`);
}

type AuthedRequest = Request & { user?: User; store?: UserStore };
/** The logged-in user's data store (only valid behind requireUser). */
const S = (req: Request) => (req as AuthedRequest).store!;

app.post("/api/auth/signup", (req, res) => {
  try {
    const { name = "", email = "", password = "" } = req.body ?? {};
    const user = auth.signup(String(name), String(email), String(password));
    setSession(res, auth.createSession(user.id));
    res.status(201).json(auth.publicUser(user));
  } catch (err) {
    if (err instanceof AuthError) return res.status(400).json({ error: err.message });
    throw err;
  }
});

app.post("/api/auth/login", (req, res) => {
  try {
    const user = auth.login(String(req.body?.email ?? ""), String(req.body?.password ?? ""));
    setSession(res, auth.createSession(user.id));
    res.json(auth.publicUser(user));
  } catch (err) {
    if (err instanceof AuthError) return res.status(401).json({ error: err.message });
    throw err;
  }
});

app.post("/api/auth/logout", (req, res) => {
  auth.endSession(sessionToken(req));
  setSession(res, null);
  res.status(204).end();
});

app.get("/api/auth/me", (req, res) => {
  const user = auth.userForSession(sessionToken(req));
  res.json(user ? auth.publicUser(user) : null);
});

// Everything below (except status) needs a logged-in user and only sees that user's data.
app.use("/api", (req, res, next) => {
  if (req.path === "/status") return next();
  const user = auth.userForSession(sessionToken(req));
  if (!user) return res.status(401).json({ error: "Please log in to continue." });
  (req as AuthedRequest).user = user;
  (req as AuthedRequest).store = userStore(user);
  next();
});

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

app.get("/api/profile", (req, res) => res.json(S(req).getProfile()));
app.put("/api/profile", (req, res) => res.json(S(req).setProfile(req.body ?? {})));

app.get("/api/jobs", (req, res) => res.json(S(req).listJobs()));
app.post("/api/jobs", (req, res) => res.status(201).json(S(req).addJob(req.body ?? {})));
app.patch("/api/jobs/:id", (req, res) => {
  const job = S(req).updateJob(req.params.id, req.body ?? {});
  job ? res.json(job) : notFound(res, "Job");
});
app.delete("/api/jobs/:id", (req, res) => {
  S(req).deleteJob(req.params.id) ? res.status(204).end() : notFound(res, "Job");
});

function requireJob(req: Request, res: Response): Job | undefined {
  const job = S(req).getJob(String(req.params.id));
  if (!job) notFound(res, "Job");
  return job;
}

app.post(
  "/api/ai/analyze/:id",
  handle(async (req, res) => {
    const job = requireJob(req, res);
    if (!job) return;
    return S(req).updateJob(job.id, { analysis: await ai.analyzeJob(S(req).getProfile(), job) });
  }),
);

app.post(
  "/api/ai/suggestions",
  handle((req) => ai.suggest(S(req).getProfile(), S(req).listJobs(), S(req).listInterviews())),
);

app.get("/api/resume/review", (req, res) => res.json(S(req).getResumeReview() ?? null));
app.post(
  "/api/ai/resume-review",
  handle(async (req) => S(req).setResumeReview(await ai.reviewResume(S(req).getProfile()))),
);

app.post("/api/ai/research", (req, res) => {
  const { company, role, focus, jobId } = req.body ?? {};
  if (!company) return res.status(400).json({ error: "company is required" });
  sse(res, async (emit) => {
    const c = collector(emit);
    await ai.researchCompany(S(req).getProfile(), { company, role, focus }, c.emit);
    if (jobId && S(req).getJob(jobId) && c.text()) {
      S(req).updateJob(jobId, { research: { markdown: c.text(), sources: c.sources(), at: new Date().toISOString() } });
    }
  });
});

app.post("/api/ai/discover", (req, res) => {
  sse(res, (emit) => ai.discoverJobs(S(req).getProfile(), String(req.body?.query ?? ""), emit));
});

app.post("/api/ai/cover-letter/:id", (req, res) => {
  const job = requireJob(req, res);
  if (!job) return;
  sse(res, async (emit) => {
    const c = collector(emit);
    await ai.coverLetter(S(req).getProfile(), job, String(req.body?.tone ?? ""), c.emit);
    if (c.text()) S(req).updateJob(job.id, { coverLetter: c.text() });
  });
});

app.post("/api/ai/chat", (req, res) => {
  const history = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const clean = history
    .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-30);
  if (!clean.length || clean.at(-1).role !== "user") return res.status(400).json({ error: "Last message must be from the user" });
  sse(res, (emit) => ai.chat(S(req).getProfile(), S(req).listJobs(), clean, emit));
});

// ---------- candidate: coding practice ----------

app.get("/api/practice", (req, res) => res.json({ problems: S(req).listPractice(), plan: S(req).getPracticePlan() ?? null }));
app.post(
  "/api/ai/practice",
  handle(async (req) => {
    const b = req.body ?? {};
    const platform = ["LeetCode", "HackerRank"].includes(b.platform) ? b.platform : "both";
    const store = S(req);
    const out = await ai.suggestPractice(store.getProfile(), store.listPractice(), {
      count: Math.min(12, Math.max(3, Number(b.count) || 6)),
      focus: String(b.focus ?? "").slice(0, 200),
      platform,
      level: String(b.level ?? ""),
    });
    const added = store.addPractice(out.problems, { focusAreas: out.focusAreas });
    return { added: added.length, problems: store.listPractice(), plan: store.getPracticePlan() };
  }),
);
app.patch("/api/practice/:id", (req, res) => {
  const status = req.body?.status;
  if (!["todo", "solved", "skipped"].includes(status)) return res.status(400).json({ error: "Invalid status" });
  const p = S(req).updatePractice(req.params.id, status);
  p ? res.json(p) : notFound(res, "Problem");
});
app.delete("/api/practice/:id", (req, res) => {
  S(req).deletePractice(req.params.id);
  res.status(204).end();
});

// ---------- candidate: AI mock interviews ----------

const TYPES = ["behavioral", "technical", "mixed", "hr"] as const;
const LEVELS = ["intern", "junior", "mid", "senior"] as const;

app.get("/api/interviews", (req, res) => res.json(S(req).listInterviews()));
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
  res.status(201).json(S(req).saveInterview({ setup, transcript: [] }));
});
app.get("/api/interviews/:id", (req, res) => {
  const s = S(req).getInterview(req.params.id);
  s ? res.json(s) : notFound(res, "Interview");
});
app.delete("/api/interviews/:id", (req, res) => {
  S(req).deleteInterview(req.params.id);
  res.status(204).end();
});

/** Records the candidate's answer (if any) and streams the interviewer's next message. */
app.post("/api/ai/interview/:id/turn", (req, res) => {
  const session = S(req).getInterview(req.params.id);
  if (!session) return notFound(res, "Interview");
  if (session.report) return res.status(400).json({ error: "This interview is already finished." });
  const answer = String(req.body?.answer ?? "").trim();
  const last = session.transcript.at(-1);
  if (last?.role === "interviewer" && !answer) return res.status(400).json({ error: "Type or say your answer first." });

  if (answer) session.transcript.push({ role: "candidate", content: answer });
  S(req).saveInterview(session);
  sse(res, async (emit) => {
    try {
      const { text, done } = await ai.interviewTurn(S(req).getProfile(), session, emit);
      if (text) session.transcript.push({ role: "interviewer", content: text });
      S(req).saveInterview(session);
      emit({ type: "result", data: { done } });
    } catch (err) {
      // Let the candidate retry the same answer instead of losing it.
      if (answer) session.transcript.pop();
      S(req).saveInterview(session);
      throw err;
    }
  });
});

app.post(
  "/api/ai/interview/:id/evaluate",
  handle(async (req, res) => {
    const session = S(req).getInterview(String(req.params.id));
    if (!session) return notFound(res, "Interview");
    session.report = await ai.evaluateInterview(S(req).getProfile(), session);
    return S(req).saveInterview(session);
  }),
);

// ---------- interviewer: roles & candidates ----------

app.get("/api/roles", (req, res) => res.json(S(req).listRoles()));
app.post("/api/roles", (req, res) => res.status(201).json(S(req).addRole(req.body ?? {})));
app.patch("/api/roles/:id", (req, res) => {
  const r = S(req).updateRole(req.params.id, req.body ?? {});
  r ? res.json(r) : notFound(res, "Role");
});
app.delete("/api/roles/:id", (req, res) => {
  S(req).deleteRole(req.params.id);
  res.status(204).end();
});

app.post("/api/roles/:id/candidates", (req, res) => {
  const c = S(req).addCandidate(req.params.id, req.body ?? {});
  c ? res.status(201).json(c) : notFound(res, "Role");
});
app.patch("/api/roles/:id/candidates/:cid", (req, res) => {
  const { stage, name, email, resume } = req.body ?? {};
  const c = S(req).updateCandidate(req.params.id, req.params.cid, Object.fromEntries(Object.entries({ stage, name, email, resume }).filter(([, v]) => v !== undefined)));
  c ? res.json(c) : notFound(res, "Candidate");
});
app.delete("/api/roles/:id/candidates/:cid", (req, res) => {
  S(req).deleteCandidate(req.params.id, req.params.cid);
  res.status(204).end();
});

function requireCandidate(req: Request, res: Response) {
  const { role, cand } = S(req).getCandidate(String(req.params.id), String(req.params.cid));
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
    return S(req).updateCandidate(rc.role.id, rc.cand.id, { screening, ...(rc.cand.stage === "new" && { stage: "screened" as const }) });
  }),
);

app.post(
  "/api/ai/kit/:id/:cid",
  handle(async (req, res) => {
    const rc = requireCandidate(req, res);
    if (!rc) return;
    return S(req).updateCandidate(rc.role.id, rc.cand.id, { kit: await ai.interviewKit(rc.role, rc.cand) });
  }),
);

app.post(
  "/api/ai/score/:id/:cid",
  handle(async (req, res) => {
    const rc = requireCandidate(req, res);
    if (!rc) return;
    const scored = await ai.scoreAnswer(rc.role, rc.cand, String(req.body?.question ?? ""), String(req.body?.notes ?? ""));
    return S(req).updateCandidate(rc.role.id, rc.cand.id, { answers: [...rc.cand.answers, scored] });
  }),
);

app.delete("/api/roles/:id/candidates/:cid/answers/:idx", (req, res) => {
  const { cand } = S(req).getCandidate(req.params.id, req.params.cid);
  if (!cand) return notFound(res, "Candidate");
  const answers = cand.answers.filter((_, i) => i !== Number(req.params.idx));
  res.json(S(req).updateCandidate(req.params.id, req.params.cid, { answers }));
});

app.post(
  "/api/ai/decision/:id/:cid",
  handle(async (req, res) => {
    const rc = requireCandidate(req, res);
    if (!rc) return;
    const decision = { ...(await ai.hiringDecision(rc.role, rc.cand)), decidedAt: new Date().toISOString() };
    return S(req).updateCandidate(rc.role.id, rc.cand.id, { decision });
  }),
);

// ---------- static frontend (production) ----------

const dist = path.resolve("dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, "index.html")));
}

const port = Number(process.env.PORT ?? 8787);
app.listen(port, async () => {
  const web = ai.engine.webProvider ? `, web search via ${ai.engine.webProvider}` : ", no web search (add a cloud key for it)";
  console.log(`ShadowMe API on http://localhost:${port}  (AI: ${ai.engine.provider} / ${ai.engine.model}${web})`);
  const h = await ai.engineHealth();
  if (!h.ok) console.warn(`  ⚠ ${h.message}`);
  else ai.warmup();
});
