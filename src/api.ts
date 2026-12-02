export type JobStatus = "saved" | "applied" | "interview" | "offer" | "rejected";
export const STATUSES: JobStatus[] = ["saved", "applied", "interview", "offer", "rejected"];

export interface Profile {
  name: string;
  headline: string;
  resume: string;
  targetRoles: string;
  locations: string;
  preferences: string;
}

export interface MatchAnalysis {
  matchScore: number;
  verdict: string;
  strengths: string[];
  gaps: string[];
  missingKeywords: string[];
  resumeBullets: string[];
  interviewQuestions: string[];
  redFlags: string[];
  nextSteps: string[];
  analyzedAt: string;
}

export interface Source {
  title: string;
  url: string;
}

export interface Job {
  id: string;
  title: string;
  company: string;
  url: string;
  location: string;
  salary: string;
  description: string;
  notes: string;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
  analysis?: MatchAnalysis;
  coverLetter?: string;
  research?: { markdown: string; sources: Source[]; at: string };
}

export interface Suggestions {
  summary: string;
  nextActions: { jobId: string | null; title: string; detail: string; priority: "high" | "medium" | "low" }[];
  roleIdeas: { title: string; why: string }[];
  searchQueries: string[];
  skillsToBuild: { skill: string; why: string; howToStart: string }[];
}

export interface ResumeReview {
  overallScore: number;
  atsScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  sectionFeedback: { section: string; score: number; feedback: string }[];
  rewrittenBullets: { original: string; improved: string }[];
  missingSections: string[];
  keywordsToAdd: string[];
  reviewedAt: string;
}

export type InterviewType = "behavioral" | "technical" | "mixed" | "hr";
export type Level = "intern" | "junior" | "mid" | "senior";

export interface InterviewSetup {
  role: string;
  company: string;
  type: InterviewType;
  level: Level;
  questions: number;
  jobId?: string;
}

export interface InterviewReport {
  overallScore: number;
  verdict: string;
  dimensions: { name: string; score: number; comment: string }[];
  perQuestion: { question: string; score: number; feedback: string; strongerAnswer: string }[];
  strengths: string[];
  improvements: string[];
}

export interface InterviewSession {
  id: string;
  setup: InterviewSetup;
  transcript: { role: "interviewer" | "candidate"; content: string }[];
  report?: InterviewReport;
  createdAt: string;
}

export type Stage = "new" | "screened" | "interview" | "offer" | "rejected";
export const STAGES: Stage[] = ["new", "screened", "interview", "offer", "rejected"];

export interface Screening {
  score: number;
  recommendation: "strong yes" | "yes" | "maybe" | "no";
  summary: string;
  strengths: string[];
  concerns: string[];
  mustHaves: { requirement: string; met: "yes" | "partial" | "no"; evidence: string }[];
  screenedAt: string;
}

export interface ScoredAnswer {
  question: string;
  notes: string;
  score: number;
  assessment: string;
  followUp: string;
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  resume: string;
  stage: Stage;
  screening?: Screening;
  kit?: { questions: { question: string; why: string; lookFor: string; redFlags: string }[] };
  answers: ScoredAnswer[];
  decision?: { recommendation: "strong hire" | "hire" | "lean no" | "no hire"; rationale: string; risks: string[]; nextSteps: string[]; decidedAt: string };
  createdAt: string;
}

export interface Role {
  id: string;
  title: string;
  team: string;
  location: string;
  description: string;
  candidates: Candidate[];
  createdAt: string;
}

export interface EngineStatus {
  provider: "ollama" | "claude" | "gemini" | "grok";
  model: string;
  local: boolean;
  webProvider: string | null;
  health: { ok: boolean; message?: string };
}

export interface SearchLinks {
  mode: "links";
  searches: { title: string; keywords: string; location: string; why: string; links: { board: string; url: string }[] }[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface PracticeProblem {
  id: string;
  title: string;
  platform: "LeetCode" | "HackerRank";
  difficulty: "Easy" | "Medium" | "Hard";
  topic: string;
  why: string;
  url: string;
  status: "todo" | "solved" | "skipped";
  addedAt: string;
}

export interface PracticeState {
  problems: PracticeProblem[];
  plan: { focusAreas: { topic: string; why: string }[]; updatedAt: string } | null;
}

export interface DiscoveredJob {
  title: string;
  company: string;
  location: string;
  url: string;
  salary: string;
  summary: string;
  whyFit: string;
  fitScore: number;
}

export type StreamEvent =
  | { type: "text"; text: string }
  | { type: "status"; text: string }
  | { type: "source"; title: string; url: string }
  | { type: "result"; data: unknown }
  | { type: "error"; message: string }
  | { type: "done" };

async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !url.startsWith("/api/auth/")) window.dispatchEvent(new Event("shadowme:logged-out"));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  me: () => req<User | null>("GET", "/api/auth/me"),
  login: (email: string, password: string) => req<User>("POST", "/api/auth/login", { email, password }),
  signup: (name: string, email: string, password: string) => req<User>("POST", "/api/auth/signup", { name, email, password }),
  logout: () => req<void>("POST", "/api/auth/logout", {}),

  getPractice: () => req<PracticeState>("GET", "/api/practice"),
  suggestPractice: (o: { count: number; focus: string; platform: string; level: string }) => req<PracticeState & { added: number }>("POST", "/api/ai/practice", o),
  setPracticeStatus: (id: string, status: PracticeProblem["status"]) => req<PracticeProblem>("PATCH", `/api/practice/${id}`, { status }),
  deletePractice: (id: string) => req<void>("DELETE", `/api/practice/${id}`),

  status: () => req<EngineStatus>("GET", "/api/status"),
  getProfile: () => req<Profile>("GET", "/api/profile"),
  saveProfile: (p: Profile) => req<Profile>("PUT", "/api/profile", p),
  listJobs: () => req<Job[]>("GET", "/api/jobs"),
  addJob: (j: Partial<Job>) => req<Job>("POST", "/api/jobs", j),
  updateJob: (id: string, patch: Partial<Job>) => req<Job>("PATCH", `/api/jobs/${id}`, patch),
  deleteJob: (id: string) => req<void>("DELETE", `/api/jobs/${id}`),
  analyze: (id: string) => req<Job>("POST", `/api/ai/analyze/${id}`),
  suggestions: () => req<Suggestions>("POST", "/api/ai/suggestions"),

  getResumeReview: () => req<ResumeReview | null>("GET", "/api/resume/review"),
  reviewResume: () => req<ResumeReview>("POST", "/api/ai/resume-review"),

  listInterviews: () => req<InterviewSession[]>("GET", "/api/interviews"),
  getInterview: (id: string) => req<InterviewSession>("GET", `/api/interviews/${id}`),
  createInterview: (s: Partial<InterviewSetup>) => req<InterviewSession>("POST", "/api/interviews", s),
  deleteInterview: (id: string) => req<void>("DELETE", `/api/interviews/${id}`),
  evaluateInterview: (id: string) => req<InterviewSession>("POST", `/api/ai/interview/${id}/evaluate`),

  listRoles: () => req<Role[]>("GET", "/api/roles"),
  addRole: (r: Partial<Role>) => req<Role>("POST", "/api/roles", r),
  updateRole: (id: string, r: Partial<Role>) => req<Role>("PATCH", `/api/roles/${id}`, r),
  deleteRole: (id: string) => req<void>("DELETE", `/api/roles/${id}`),
  addCandidate: (roleId: string, c: Partial<Candidate>) => req<Candidate>("POST", `/api/roles/${roleId}/candidates`, c),
  updateCandidate: (roleId: string, id: string, c: Partial<Candidate>) => req<Candidate>("PATCH", `/api/roles/${roleId}/candidates/${id}`, c),
  deleteCandidate: (roleId: string, id: string) => req<void>("DELETE", `/api/roles/${roleId}/candidates/${id}`),
  deleteAnswer: (roleId: string, id: string, idx: number) => req<Candidate>("DELETE", `/api/roles/${roleId}/candidates/${id}/answers/${idx}`),
  screen: (roleId: string, id: string) => req<Candidate>("POST", `/api/ai/screen/${roleId}/${id}`),
  kit: (roleId: string, id: string) => req<Candidate>("POST", `/api/ai/kit/${roleId}/${id}`),
  scoreAnswer: (roleId: string, id: string, question: string, notes: string) => req<Candidate>("POST", `/api/ai/score/${roleId}/${id}`, { question, notes }),
  decision: (roleId: string, id: string) => req<Candidate>("POST", `/api/ai/decision/${roleId}/${id}`),

  /** Extracts text from a PDF/DOCX/TXT resume on the server. */
  async parseResume(file: File): Promise<string> {
    const res = await fetch("/api/resume/parse", {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", "X-Filename": encodeURIComponent(file.name) },
      body: file,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Upload failed (${res.status})`);
    return data.text as string;
  },
};

/** POSTs and reads a Server-Sent Events stream, calling onEvent for each event. */
export async function stream(url: string, body: unknown, onEvent: (e: StreamEvent) => void, signal?: AbortSignal) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, i);
      buf = buf.slice(i + 2);
      if (chunk.startsWith("data: ")) onEvent(JSON.parse(chunk.slice(6)));
    }
  }
}
