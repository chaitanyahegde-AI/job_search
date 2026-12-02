import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export type JobStatus = "saved" | "applied" | "interview" | "offer" | "rejected";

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
  research?: { markdown: string; sources: { title: string; url: string }[]; at: string };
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

export interface InterviewSetup {
  role: string;
  company: string;
  type: "behavioral" | "technical" | "mixed" | "hr";
  level: "intern" | "junior" | "mid" | "senior";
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

export interface Screening {
  score: number;
  recommendation: "strong yes" | "yes" | "maybe" | "no";
  summary: string;
  strengths: string[];
  concerns: string[];
  mustHaves: { requirement: string; met: "yes" | "partial" | "no"; evidence: string }[];
  screenedAt: string;
}

export interface InterviewKit {
  questions: { question: string; why: string; lookFor: string; redFlags: string }[];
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
  stage: "new" | "screened" | "interview" | "offer" | "rejected";
  screening?: Screening;
  kit?: InterviewKit;
  answers: ScoredAnswer[];
  decision?: {
    recommendation: "strong hire" | "hire" | "lean no" | "no hire";
    rationale: string;
    risks: string[];
    nextSteps: string[];
    decidedAt: string;
  };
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

interface DB {
  profile: Profile;
  jobs: Job[];
  resumeReview?: ResumeReview;
  interviews: InterviewSession[];
  roles: Role[];
}

const DATA_DIR = process.env.DATA_DIR ?? path.resolve("data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const emptyProfile: Profile = {
  name: "",
  headline: "",
  resume: "",
  targetRoles: "",
  locations: "",
  preferences: "",
};

function load(): DB {
  try {
    const raw = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as Partial<DB>;
    return { profile: { ...emptyProfile, ...raw.profile }, jobs: raw.jobs ?? [], resumeReview: raw.resumeReview, interviews: raw.interviews ?? [], roles: raw.roles ?? [] };
  } catch {
    return { profile: { ...emptyProfile }, jobs: [], interviews: [], roles: [] };
  }
}

let db = load();

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

export const store = {
  getProfile: () => db.profile,
  setProfile(p: Partial<Profile>) {
    db.profile = { ...db.profile, ...pick(p, Object.keys(emptyProfile) as (keyof Profile)[]) };
    save();
    return db.profile;
  },
  listJobs: () => [...db.jobs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  getJob: (id: string) => db.jobs.find((j) => j.id === id),
  addJob(input: Partial<Job>) {
    const now = new Date().toISOString();
    const job: Job = {
      id: crypto.randomUUID(),
      title: input.title?.trim() || "Untitled role",
      company: input.company?.trim() || "Unknown company",
      url: input.url ?? "",
      location: input.location ?? "",
      salary: input.salary ?? "",
      description: input.description ?? "",
      notes: input.notes ?? "",
      status: input.status ?? "saved",
      createdAt: now,
      updatedAt: now,
    };
    db.jobs.push(job);
    save();
    return job;
  },
  updateJob(id: string, patch: Partial<Job>) {
    const job = db.jobs.find((j) => j.id === id);
    if (!job) return undefined;
    const { id: _id, createdAt: _c, ...rest } = patch;
    Object.assign(job, rest, { updatedAt: new Date().toISOString() });
    save();
    return job;
  },
  getResumeReview: () => db.resumeReview,
  setResumeReview(r: ResumeReview) {
    db.resumeReview = r;
    save();
    return r;
  },

  // ----- mock interviews (candidate side) -----
  listInterviews: () => [...db.interviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  getInterview: (id: string) => db.interviews.find((i) => i.id === id),
  saveInterview(session: Omit<InterviewSession, "id" | "createdAt"> & { id?: string }) {
    const existing = session.id ? db.interviews.find((i) => i.id === session.id) : undefined;
    if (existing) Object.assign(existing, session);
    else db.interviews.push({ ...session, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
    save();
    return existing ?? db.interviews[db.interviews.length - 1];
  },
  deleteInterview(id: string) {
    db.interviews = db.interviews.filter((i) => i.id !== id);
    save();
  },

  // ----- hiring (interviewer side) -----
  listRoles: () => [...db.roles].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  getRole: (id: string) => db.roles.find((r) => r.id === id),
  addRole(input: Partial<Role>) {
    const role: Role = {
      id: crypto.randomUUID(),
      title: input.title?.trim() || "Untitled role",
      team: input.team ?? "",
      location: input.location ?? "",
      description: input.description ?? "",
      candidates: [],
      createdAt: new Date().toISOString(),
    };
    db.roles.push(role);
    save();
    return role;
  },
  updateRole(id: string, patch: Partial<Role>) {
    const role = db.roles.find((r) => r.id === id);
    if (!role) return undefined;
    for (const k of ["title", "team", "location", "description"] as const) if (typeof patch[k] === "string") role[k] = patch[k]!;
    save();
    return role;
  },
  deleteRole(id: string) {
    db.roles = db.roles.filter((r) => r.id !== id);
    save();
  },
  getCandidate(roleId: string, candId: string) {
    const role = db.roles.find((r) => r.id === roleId);
    return { role, cand: role?.candidates.find((c) => c.id === candId) };
  },
  addCandidate(roleId: string, input: Partial<Candidate>) {
    const role = db.roles.find((r) => r.id === roleId);
    if (!role) return undefined;
    const cand: Candidate = {
      id: crypto.randomUUID(),
      name: input.name?.trim() || "Unnamed candidate",
      email: input.email ?? "",
      resume: input.resume ?? "",
      stage: "new",
      answers: [],
      createdAt: new Date().toISOString(),
    };
    role.candidates.push(cand);
    save();
    return cand;
  },
  updateCandidate(roleId: string, candId: string, patch: Partial<Candidate>) {
    const { cand } = this.getCandidate(roleId, candId);
    if (!cand) return undefined;
    const { id: _i, createdAt: _c, ...rest } = patch;
    Object.assign(cand, rest);
    save();
    return cand;
  },
  deleteCandidate(roleId: string, candId: string) {
    const role = db.roles.find((r) => r.id === roleId);
    if (role) role.candidates = role.candidates.filter((c) => c.id !== candId);
    save();
  },

  deleteJob(id: string) {
    const before = db.jobs.length;
    db.jobs = db.jobs.filter((j) => j.id !== id);
    save();
    return db.jobs.length < before;
  },
};

function pick<T extends object, K extends keyof T>(obj: T, keys: K[]): Partial<T> {
  const out: Partial<T> = {};
  for (const k of keys) if (k in obj && typeof obj[k] === "string") out[k] = obj[k];
  return out;
}
