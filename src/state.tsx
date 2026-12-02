import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type EngineStatus, type Job, type Profile } from "./api";

interface AppState {
  jobs: Job[];
  profile: Profile | null;
  status: EngineStatus | null;
  refresh: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  upsertJob: (j: Job) => void;
  setProfile: (p: Profile) => void;
  openJobId: string | null;
  openJob: (id: string | null) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [openJobId, openJob] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [j, p] = await Promise.all([api.listJobs(), api.getProfile()]);
    setJobs(j);
    setProfile(p);
  }, []);
  const refreshStatus = useCallback(async () => {
    setStatus(await api.status().catch(() => null));
  }, []);

  useEffect(() => {
    refresh().catch(() => {});
    refreshStatus();
  }, [refresh, refreshStatus]);

  const upsertJob = useCallback(
    (j: Job) => setJobs((all) => (all.some((x) => x.id === j.id) ? all.map((x) => (x.id === j.id ? j : x)) : [j, ...all])),
    [],
  );

  return (
    <Ctx.Provider value={{ jobs, profile, status, refresh, refreshStatus, upsertJob, setProfile, openJobId, openJob }}>{children}</Ctx.Provider>
  );
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}
