import { AppProvider, useApp } from "./state";
import { useRoute } from "./router";
import { Landing } from "./pages/Landing";
import { AuthPage } from "./pages/Auth";
import { Shell } from "./layouts/Shell";
import { Dashboard } from "./pages/seeker/Dashboard";
import { Pipeline } from "./pages/seeker/Pipeline";
import { JobDetail } from "./pages/seeker/JobDetail";
import { ResumeStudio } from "./pages/seeker/Resume";
import { Interviews } from "./pages/seeker/Interviews";
import { Practice } from "./pages/seeker/Practice";
import { Discover } from "./pages/seeker/Discover";
import { Research } from "./pages/seeker/Research";
import { Coach } from "./pages/seeker/Coach";
import { ProfilePage } from "./pages/seeker/Profile";
import { Roles } from "./pages/hire/Roles";
import { RoleDetail } from "./pages/hire/RoleDetail";
import { CandidateDetail } from "./pages/hire/CandidateDetail";
import { Spinner } from "./components/ui";

function Routes() {
  const [area, page, a, b] = useRoute();
  const { user, authReady, jobs, openJobId, openJob } = useApp();
  const job = jobs.find((j) => j.id === openJobId);

  if (area === "login" || area === "signup") {
    if (user) {
      location.hash = "/app";
      return null;
    }
    return <AuthPage key={area} initial={area} after="/app" />;
  }

  if (area === "app" || area === "hire") {
    if (!authReady)
      return (
        <div className="grid min-h-dvh place-items-center text-zinc-500">
          <Spinner label="Loading…" />
        </div>
      );
    // Not logged in: show the login screen, then return to the page they asked for.
    if (!user) return <AuthPage />;
  }

  if (area === "app") {
    return (
      <Shell key={user!.id} mode="seeker" page={page ?? "dashboard"}>
        {(!page || page === "dashboard") && <Dashboard />}
        {page === "pipeline" && <Pipeline />}
        {page === "resume" && <ResumeStudio />}
        {page === "interview" && <Interviews sessionId={a} />}
        {page === "practice" && <Practice />}
        {page === "discover" && <Discover />}
        {page === "research" && <Research />}
        {page === "coach" && <Coach />}
        {page === "profile" && <ProfilePage />}
        {job && <JobDetail key={job.id} job={job} onClose={() => openJob(null)} />}
      </Shell>
    );
  }
  if (area === "hire") {
    return (
      <Shell key={user!.id} mode="hire" page={page ?? "roles"}>
        {(!page || page === "roles") && !a && <Roles />}
        {page === "roles" && a && !b && <RoleDetail roleId={a} />}
        {page === "roles" && a && b && <CandidateDetail roleId={a} candId={b} />}
      </Shell>
    );
  }
  return <Landing />;
}

export default function App() {
  return (
    <AppProvider>
      <Routes />
    </AppProvider>
  );
}
