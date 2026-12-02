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

export interface PracticePlan {
  focusAreas: { topic: string; why: string }[];
  updatedAt: string;
}

interface UserData {
  profile: Profile;
  jobs: Job[];
  resumeReview?: ResumeReview;
  interviews: InterviewSession[];
  roles: Role[];
  practice: PracticeProblem[];
  practicePlan?: PracticePlan;
}

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
  data: UserData;
}

interface DB {
  users: User[];
  sessions: Record<string, { userId: string; expiresAt: string }>;
}

const DATA_DIR = process.env.DATA_DIR ?? path.resolve("data");
// Accounts live in users.json. The old single-user db.json is left untouched and unused.
const DB_FILE = path.join(DATA_DIR, "users.json");
export const SESSION_DAYS = 30;

const emptyProfile: Profile = {
  name: "",
  headline: "",
  resume: "",
  targetRoles: "",
  locations: "",
  preferences: "",
};

function emptyData(name: string): UserData {
  return { profile: { ...emptyProfile, name }, jobs: [], interviews: [], roles: [], practice: [] };
}

function load(): DB {
  try {
    const raw = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as Partial<DB>;
    const users = (raw.users ?? []).map((u) => ({ ...u, data: { ...emptyData(u.name), ...u.data, profile: { ...emptyProfile, ...u.data?.profile } } }));
    return { users, sessions: raw.sessions ?? {} };
  } catch {
    return { users: [], sessions: {} };
  }
}

const db = load();

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

// ---------- accounts & sessions ----------

function hash(password: string, salt: string) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

export class AuthError extends Error {}

export const auth = {
  signup(name: string, email: string, password: string): User {
    name = name.trim();
    email = email.trim().toLowerCase();
    if (!name) throw new AuthError("Enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthError("Enter a valid email address.");
    if (password.length < 8) throw new AuthError("Use a password with at least 8 characters.");
    if (db.users.some((u) => u.email === email)) throw new AuthError("An account with this email already exists. Log in instead.");
    const salt = crypto.randomBytes(16).toString("hex");
    const user: User = { id: crypto.randomUUID(), name, email, salt, passwordHash: hash(password, salt), createdAt: new Date().toISOString(), data: emptyData(name) };
    db.users.push(user);
    save();
    return user;
  },
  login(email: string, password: string): User {
    const user = db.users.find((u) => u.email === email.trim().toLowerCase());
    const ok = user && crypto.timingSafeEqual(Buffer.from(hash(password, user.salt), "hex"), Buffer.from(user.passwordHash, "hex"));
    if (!user || !ok) throw new AuthError("Wrong email or password.");
    return user;
  },
  createSession(userId: string) {
    const token = crypto.randomBytes(32).toString("hex");
    db.sessions[token] = { userId, expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString() };
    // drop expired sessions
    const now = new Date().toISOString();
    for (const [t, s] of Object.entries(db.sessions)) if (s.expiresAt < now) delete db.sessions[t];
    save();
    return token;
  },
  userForSession(token: string | undefined): User | undefined {
    if (!token) return undefined;
    const s = db.sessions[token];
    if (!s || s.expiresAt < new Date().toISOString()) return undefined;
    return db.users.find((u) => u.id === s.userId);
  },
  endSession(token: string | undefined) {
    if (token && db.sessions[token]) {
      delete db.sessions[token];
      save();
    }
  },
  publicUser: (u: User) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt }),
};

// ---------- per-user data ----------

export type UserStore = ReturnType<typeof userStore>;

export function userStore(user: User) {
  const d = user.data;
  return {
    getProfile: () => d.profile,
    setProfile(p: Partial<Profile>) {
      d.profile = { ...d.profile, ...pick(p, Object.keys(emptyProfile) as (keyof Profile)[]) };
      if (d.profile.name.trim()) user.name = d.profile.name.trim();
      save();
      return d.profile;
    },
    listJobs: () => [...d.jobs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    getJob: (id: string) => d.jobs.find((j) => j.id === id),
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
      d.jobs.push(job);
      save();
      return job;
    },
    updateJob(id: string, patch: Partial<Job>) {
      const job = d.jobs.find((j) => j.id === id);
      if (!job) return undefined;
      const { id: _id, createdAt: _c, ...rest } = patch;
      Object.assign(job, rest, { updatedAt: new Date().toISOString() });
      save();
      return job;
    },
    deleteJob(id: string) {
      const before = d.jobs.length;
      d.jobs = d.jobs.filter((j) => j.id !== id);
      save();
      return d.jobs.length < before;
    },
    getResumeReview: () => d.resumeReview,
    setResumeReview(r: ResumeReview) {
      d.resumeReview = r;
      save();
      return r;
    },

    // ----- mock interviews -----
    listInterviews: () => [...d.interviews].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    getInterview: (id: string) => d.interviews.find((i) => i.id === id),
    saveInterview(session: Omit<InterviewSession, "id" | "createdAt"> & { id?: string }) {
      const existing = session.id ? d.interviews.find((i) => i.id === session.id) : undefined;
      if (existing) Object.assign(existing, session);
      else d.interviews.push({ ...session, id: crypto.randomUUID(), createdAt: new Date().toISOString() });
      save();
      return existing ?? d.interviews[d.interviews.length - 1];
    },
    deleteInterview(id: string) {
      d.interviews = d.interviews.filter((i) => i.id !== id);
      save();
    },

    // ----- coding practice -----
    listPractice: () => [...d.practice].sort((a, b) => b.addedAt.localeCompare(a.addedAt)),
    getPracticePlan: () => d.practicePlan,
    addPractice(items: Omit<PracticeProblem, "id" | "status" | "addedAt">[], plan: Omit<PracticePlan, "updatedAt">) {
      const seen = new Set(d.practice.map((p) => `${p.platform}:${p.title.toLowerCase()}`));
      const now = new Date().toISOString();
      const added: PracticeProblem[] = [];
      for (const it of items) {
        const key = `${it.platform}:${it.title.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        added.push({ ...it, id: crypto.randomUUID(), status: "todo", addedAt: now });
      }
      d.practice.push(...added);
      d.practicePlan = { ...plan, updatedAt: now };
      save();
      return added;
    },
    updatePractice(id: string, status: PracticeProblem["status"]) {
      const p = d.practice.find((x) => x.id === id);
      if (!p) return undefined;
      p.status = status;
      save();
      return p;
    },
    deletePractice(id: string) {
      d.practice = d.practice.filter((x) => x.id !== id);
      save();
    },

    // ----- hiring -----
    listRoles: () => [...d.roles].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    getRole: (id: string) => d.roles.find((r) => r.id === id),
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
      d.roles.push(role);
      save();
      return role;
    },
    updateRole(id: string, patch: Partial<Role>) {
      const role = d.roles.find((r) => r.id === id);
      if (!role) return undefined;
      for (const k of ["title", "team", "location", "description"] as const) if (typeof patch[k] === "string") role[k] = patch[k]!;
      save();
      return role;
    },
    deleteRole(id: string) {
      d.roles = d.roles.filter((r) => r.id !== id);
      save();
    },
    getCandidate(roleId: string, candId: string) {
      const role = d.roles.find((r) => r.id === roleId);
      return { role, cand: role?.candidates.find((c) => c.id === candId) };
    },
    addCandidate(roleId: string, input: Partial<Candidate>) {
      const role = d.roles.find((r) => r.id === roleId);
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
      const cand = d.roles.find((r) => r.id === roleId)?.candidates.find((c) => c.id === candId);
      if (!cand) return undefined;
      const { id: _i, createdAt: _c, ...rest } = patch;
      Object.assign(cand, rest);
      save();
      return cand;
    },
    deleteCandidate(roleId: string, candId: string) {
      const role = d.roles.find((r) => r.id === roleId);
      if (role) role.candidates = role.candidates.filter((c) => c.id !== candId);
      save();
    },
  };
}

function pick<T extends object, K extends keyof T>(obj: T, keys: K[]): Partial<T> {
  const out: Partial<T> = {};
  for (const k of keys) if (k in obj && typeof obj[k] === "string") out[k] = obj[k];
  return out;
}
