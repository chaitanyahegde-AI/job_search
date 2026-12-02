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

interface DB {
  profile: Profile;
  jobs: Job[];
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
    return { profile: { ...emptyProfile, ...raw.profile }, jobs: raw.jobs ?? [] };
  } catch {
    return { profile: { ...emptyProfile }, jobs: [] };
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
