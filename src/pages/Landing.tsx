import { Logo } from "../components/Logo";
import { href } from "../router";
import { cx } from "../components/ui";

const SEEKER_FEATURES = [
  { title: "Resume studio", body: "Upload a PDF or Word resume. Get an ATS score, section-by-section feedback and stronger, truthful bullet rewrites." },
  { title: "AI mock interviews", body: "Practise with an AI interviewer tailored to the role and your resume. Answer by typing or speaking, then get a scored report." },
  { title: "Job-fit analysis", body: "Paste any job description to see your match score, missing keywords, likely questions and tailored resume bullets." },
  { title: "Application tracker", body: "A clean board from saved to offer, with AI suggestions on what to do next and cover letters in your voice." },
];

const HIRE_FEATURES = [
  { title: "Bulk resume screening", body: "Drop in a stack of resumes. Each one is scored against your role with must-have checks and evidence." },
  { title: "Tailored interview kits", body: "Questions built from each candidate's resume and gaps, with what to look for and the red flags." },
  { title: "Live interview scoring", body: "Jot notes as the candidate answers. AI scores each answer and suggests the best follow-up question." },
  { title: "Hiring recommendation", body: "Turn screening plus interview evidence into a clear, bias-aware hire / no-hire write-up." },
];

function Check() {
  return (
    <svg className="mt-0.5 size-5 shrink-0 text-white" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
    </svg>
  );
}

function PreviewCard() {
  const dims = [
    ["Communication", 84],
    ["Relevance", 78],
    ["Depth", 66],
    ["Structure", 81],
  ] as const;
  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-tr from-brand-500/25 via-violet-500/15 to-sky-400/20 blur-2xl" />
      <div className="rounded-2xl bg-white p-6 shadow-xl ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase dark:text-brand-400">Mock interview report</p>
            <p className="mt-1 font-semibold">Backend Engineer · Technical</p>
          </div>
          <div className="grid size-16 place-items-center rounded-full border-[5px] border-emerald-500 text-lg font-bold">78</div>
        </div>
        <div className="mt-5 space-y-3">
          {dims.map(([k, v]) => (
            <div key={k}>
              <div className="flex justify-between text-xs text-zinc-500">
                <span>{k}</span>
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">{v}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div className={cx("h-2 rounded-full", v >= 75 ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${v}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 rounded-xl bg-zinc-50 p-4 text-sm dark:bg-zinc-950">
          <p className="font-semibold">Next time</p>
          <p className="mt-1 text-zinc-600 dark:text-zinc-400">Quantify the impact of your caching project and walk through the trade-offs you considered.</p>
        </div>
      </div>
      <div className="absolute -bottom-6 -left-6 hidden rounded-xl bg-white px-4 py-3 shadow-lg ring-1 ring-zinc-200 sm:block dark:bg-zinc-900 dark:ring-zinc-800">
        <p className="text-xs text-zinc-500">Resume ATS score</p>
        <p className="text-xl font-bold text-emerald-600">91 / 100</p>
      </div>
    </div>
  );
}

export function Landing() {
  return (
    <div className="bg-white dark:bg-zinc-950">
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur dark:border-zinc-800/70 dark:bg-zinc-950/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-zinc-600 md:flex dark:text-zinc-400">
            <a href="#seekers" className="hover:text-zinc-900 dark:hover:text-white">For job seekers</a>
            <a href="#hiring" className="hover:text-zinc-900 dark:hover:text-white">For interviewers</a>
            <a href="#how" className="hover:text-zinc-900 dark:hover:text-white">How it works</a>
          </nav>
          <a href={href("/app")} className="rounded-lg bg-zinc-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200">
            Open app
          </a>
        </div>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,var(--color-brand-100),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--color-brand-900)_60%,transparent),transparent_60%)]" />
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-200 dark:bg-brand-900/40 dark:text-brand-300 dark:ring-brand-800">
              <span className="size-1.5 rounded-full bg-emerald-500" /> Runs on your machine · no rate limits
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Interview-ready on one side. <span className="bg-gradient-to-r from-brand-600 to-violet-600 bg-clip-text text-transparent">Hire-ready</span> on the other.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-zinc-600 dark:text-zinc-400">
              ShadowMe is an AI workspace for both sides of the interview table. Candidates polish their resume and rehearse with an AI interviewer. Interviewers screen resumes, build interview kits and score answers, all on a private AI engine that runs on your own computer.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={href("/app")} className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-500">
                I'm looking for a job →
              </a>
              <a href={href("/hire")} className="rounded-xl bg-white px-5 py-3 text-sm font-semibold ring-1 ring-zinc-300 hover:bg-zinc-50 dark:bg-zinc-900 dark:ring-zinc-700 dark:hover:bg-zinc-800">
                I'm hiring
              </a>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 text-sm">
              {[
                ["₹0", "API costs"],
                ["∞", "AI requests"],
                ["100%", "Private data"],
              ].map(([v, k]) => (
                <div key={k}>
                  <dt className="text-2xl font-bold">{v}</dt>
                  <dd className="text-zinc-500">{k}</dd>
                </div>
              ))}
            </dl>
          </div>
          <PreviewCard />
        </div>
      </section>

      {/* seekers */}
      <section id="seekers" className="border-t border-zinc-200 py-20 dark:border-zinc-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-sm font-semibold text-brand-600 dark:text-brand-400">For job seekers</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">From resume to offer, with a coach that never gets tired</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {SEEKER_FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl bg-zinc-50 p-6 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
                <h3 className="font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* hiring */}
      <section id="hiring" className="bg-zinc-950 py-20 text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <p className="text-sm font-semibold text-brand-300">For interviewers & recruiters</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Structured, fair, fast hiring</h2>
            <p className="mt-4 text-zinc-400">Every assessment is grounded in resume and interview evidence, and the AI is instructed to ignore protected characteristics. Candidate data never leaves your machine.</p>
            <a href={href("/hire")} className="mt-8 inline-flex rounded-xl bg-white px-5 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-200">
              Open the hiring workspace →
            </a>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-3">
            {HIRE_FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl bg-white/5 p-6 ring-1 ring-white/10">
                <h3 className="font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-zinc-400">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              ["Install the free AI engine", "Download Ollama and pull a model once. It runs on your own computer, so there are no keys, bills or rate limits."],
              ["Upload a resume", "Candidates upload their own resume; interviewers drop in applicants' resumes for a role."],
              ["Practise or assess", "Run AI mock interviews, screen candidates, generate kits and get scored, actionable reports."],
            ].map(([t, b], i) => (
              <li key={t} className="rounded-2xl p-6 ring-1 ring-zinc-200 dark:ring-zinc-800">
                <span className="grid size-9 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
                <h3 className="mt-4 font-semibold">{t}</h3>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{b}</p>
              </li>
            ))}
          </ol>
          <div className="mt-12 rounded-2xl bg-brand-600 p-8 text-white sm:p-10">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div>
                <h3 className="text-2xl font-bold">Private by design</h3>
                <ul className="mt-4 space-y-2 text-sm text-brand-50">
                  {["AI runs locally through Ollama: your resume and candidates' data stay on your machine", "Add a cloud key later only if you want live web search", "Open source and yours to change"].map((t) => (
                    <li key={t} className="flex gap-2">
                      <Check />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <a href={href("/app")} className="shrink-0 rounded-xl bg-white px-6 py-3 text-center text-sm font-semibold text-brand-700 hover:bg-brand-50">
                Get started
              </a>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-200 py-8 text-sm text-zinc-500 dark:border-zinc-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <Logo className="text-zinc-900 dark:text-white" />
          <p>AI feedback is guidance, not a guarantee. Always review important decisions yourself.</p>
        </div>
      </footer>
    </div>
  );
}
