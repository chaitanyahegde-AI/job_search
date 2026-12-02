import { useCallback, useEffect, useState } from "react";
import { api, type Job, type Profile } from "./api";
import { Dashboard } from "./pages/Dashboard";
import { Pipeline } from "./pages/Pipeline";
import { JobDetail } from "./pages/JobDetail";
import { Discover } from "./pages/Discover";
import { Research } from "./pages/Research";
import { Coach } from "./pages/Coach";
import { ProfilePage } from "./pages/Profile";

export type Page = "dashboard" | "pipeline" | "discover" | "research" | "coach" | "profile";

const NAV: { id: Page; label: string; icon: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: "◎" },
  { id: "pipeline", label: "Pipeline", icon: "▤" },
  { id: "discover", label: "Discover", icon: "⌕" },
  { id: "research", label: "Research", icon: "◈" },
  { id: "coach", label: "AI Coach", icon: "✦" },
  { id: "profile", label: "Profile", icon: "◉" },
];

export interface AppCtx {
  jobs: Job[];
  profile: Profile | null;
  refresh: () => Promise<void>;
  upsertJob: (j: Job) => void;
  openJob: (id: string) => void;
  go: (p: Page) => void;
  setProfile: (p: Profile) => void;
}

export default function App() {
  const [page, setPage] = useState<Page>(() => (location.hash.slice(1) as Page) || "dashboard");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ demo: boolean; model: string } | null>(null);

  const refresh = useCallback(async () => {
    const [j, p] = await Promise.all([api.listJobs(), api.getProfile()]);
    setJobs(j);
    setProfile(p);
  }, []);

  useEffect(() => {
    refresh();
    api.status().then(setStatus).catch(() => {});
  }, [refresh]);

  useEffect(() => {
    location.hash = page;
  }, [page]);

  const ctx: AppCtx = {
    jobs,
    profile,
    refresh,
    upsertJob: (j) => setJobs((all) => (all.some((x) => x.id === j.id) ? all.map((x) => (x.id === j.id ? j : x)) : [j, ...all])),
    openJob: setOpenId,
    go: setPage,
    setProfile,
  };

  const openJob = jobs.find((j) => j.id === openId);
  const profileEmpty = profile && !profile.resume.trim();

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo">◆</span>
          <div>
            <strong>Job Scout</strong>
            <small>AI job research</small>
          </div>
        </div>
        <nav>
          {NAV.map((n) => (
            <button key={n.id} className={`nav-item ${page === n.id ? "active" : ""}`} onClick={() => setPage(n.id)}>
              <span className="nav-icon" aria-hidden>
                {n.icon}
              </span>
              {n.label}
              {n.id === "pipeline" && jobs.length > 0 && <span className="badge">{jobs.length}</span>}
            </button>
          ))}
        </nav>
        {status && (
          <div className={`model-pill ${status.demo ? "demo" : ""}`} title={status.demo ? "No API key found: AI responses are sample data" : `Using ${status.model}`}>
            {status.demo ? "Demo mode" : status.model}
          </div>
        )}
      </aside>

      <main className="main">
        {profileEmpty && page !== "profile" && (
          <div className="banner">
            Add your resume in <button className="link" onClick={() => setPage("profile")}>Profile</button> so every AI feature is personalised to you.
          </div>
        )}
        {page === "dashboard" && <Dashboard ctx={ctx} />}
        {page === "pipeline" && <Pipeline ctx={ctx} />}
        {page === "discover" && <Discover ctx={ctx} />}
        {page === "research" && <Research ctx={ctx} />}
        {page === "coach" && <Coach ctx={ctx} />}
        {page === "profile" && <ProfilePage ctx={ctx} />}
      </main>

      {openJob && <JobDetail key={openJob.id} job={openJob} ctx={ctx} onClose={() => setOpenId(null)} />}
    </div>
  );
}
