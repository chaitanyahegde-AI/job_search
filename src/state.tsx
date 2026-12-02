import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type EngineStatus, type Job, type Profile, type User } from "./api";

interface AppState {
  user: User | null;
  authReady: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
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

// Browser-side caches (chat history, cached suggestions) are kept per user.
let currentUserId = "";
export const userKey = (base: string) => `${base}.${currentUserId || "anon"}`;

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [openJobId, openJob] = useState<string | null>(null);

  const clearData = useCallback(() => {
    setJobs([]);
    setProfileState(null);
    openJob(null);
  }, []);

  const refresh = useCallback(async () => {
    const [j, p] = await Promise.all([api.listJobs(), api.getProfile()]);
    setJobs(j);
    setProfileState(p);
  }, []);
  const refreshStatus = useCallback(async () => {
    setStatus(await api.status().catch(() => null));
  }, []);

  const adopt = useCallback(
    async (u: User | null) => {
      currentUserId = u?.id ?? "";
      setUser(u);
      clearData();
      if (u) await refresh().catch(() => {});
    },
    [clearData, refresh],
  );

  useEffect(() => {
    api
      .me()
      .then(adopt)
      .catch(() => adopt(null))
      .finally(() => setAuthReady(true));
    refreshStatus();
    // Any 401 from the API (e.g. session expired) logs the UI out.
    const onLoggedOut = () => adopt(null);
    window.addEventListener("shadowme:logged-out", onLoggedOut);
    return () => window.removeEventListener("shadowme:logged-out", onLoggedOut);
  }, [adopt, refreshStatus]);

  const login = useCallback(async (email: string, password: string) => adopt(await api.login(email, password)), [adopt]);
  const signup = useCallback(async (name: string, email: string, password: string) => adopt(await api.signup(name, email, password)), [adopt]);
  const logout = useCallback(async () => {
    await api.logout().catch(() => {});
    await adopt(null);
  }, [adopt]);

  const upsertJob = useCallback(
    (j: Job) => setJobs((all) => (all.some((x) => x.id === j.id) ? all.map((x) => (x.id === j.id ? j : x)) : [j, ...all])),
    [],
  );
  const setProfile = useCallback((p: Profile) => {
    setProfileState(p);
    if (p.name.trim()) setUser((u) => (u ? { ...u, name: p.name.trim() } : u));
  }, []);

  return (
    <Ctx.Provider value={{ user, authReady, login, signup, logout, jobs, profile, status, refresh, refreshStatus, upsertJob, setProfile, openJobId, openJob }}>
      {children}
    </Ctx.Provider>
  );
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}
