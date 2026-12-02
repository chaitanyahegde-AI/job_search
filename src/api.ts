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
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  status: () => req<{ demo: boolean; model: string }>("GET", "/api/status"),
  getProfile: () => req<Profile>("GET", "/api/profile"),
  saveProfile: (p: Profile) => req<Profile>("PUT", "/api/profile", p),
  listJobs: () => req<Job[]>("GET", "/api/jobs"),
  addJob: (j: Partial<Job>) => req<Job>("POST", "/api/jobs", j),
  updateJob: (id: string, patch: Partial<Job>) => req<Job>("PATCH", `/api/jobs/${id}`, patch),
  deleteJob: (id: string) => req<void>("DELETE", `/api/jobs/${id}`),
  analyze: (id: string) => req<Job>("POST", `/api/ai/analyze/${id}`),
  suggestions: () => req<Suggestions>("POST", "/api/ai/suggestions"),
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
