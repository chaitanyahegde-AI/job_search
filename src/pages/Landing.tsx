import { Logo } from "../components/Logo";
import { href } from "../router";
import { Icon, ThemeToggle, cx } from "../components/ui";

const SEEKER_FEATURES = [
  { icon: "description", title: "Resume studio", body: "Instant ATS scoring, section-by-section feedback and one-click stronger bullet rewrites." },
  { icon: "record_voice_over", title: "AI mock interviews", body: "Voice or text practice tailored to the role and your resume, with a detailed scoring report." },
  { icon: "analytics", title: "Job-fit analysis", body: "Compare your resume against any job description to spot missing keywords and high-leverage gaps." },
  { icon: "view_kanban", title: "Application tracker", body: "Keep every saved role, interview round and offer organised in one calm pipeline." },
];

const HIRE_FEATURES = [
  { icon: "fact_check", title: "Bulk resume screening", body: "Drop in a stack of PDFs and score every candidate against your job description, with cited evidence." },
  { icon: "quiz", title: "Tailored interview kits", body: "Role- and candidate-specific questions with clear look-fors and red flags for your panel." },
  { icon: "rate_review", title: "Live interview scoring", body: "Jot rough notes during the call and get instant answer scores plus follow-up prompts." },
  { icon: "gavel", title: "Hiring recommendation", body: "Turn screening and interview evidence into a clear hire rationale, risks and next steps." },
];

function PreviewCard() {
  const dims = [
    ["Technical depth", 84],
    ["Communication", 80],
    ["Structure", 72],
    ["Relevance", 76],
  ] as const;
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="absolute -inset-8 -z-10 rounded-[2.5rem] bg-gradient-to-tr from-brand-500/20 via-violet-brand/10 to-transparent blur-2xl" />
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_20px_40px_-12px_rgba(9,9,11,0.12)] dark:border-zinc-800 dark:bg-ink">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-brand-600 dark:text-brand-300">Mock interview report</p>
            <p className="mt-1 text-lg font-semibold">Backend Engineer · Razorpay</p>
            <p className="text-sm text-zinc-500">Technical · Mid-level · <span className="font-mono text-xs">gemma3:4b</span></p>
          </div>
          <svg width="68" height="68" viewBox="0 0 68 68" className="shrink-0" aria-label="Score 78">
            <circle cx="34" cy="34" r="29" fill="none" strokeWidth="5" className="stroke-zinc-200 dark:stroke-zinc-800" />
            <circle cx="34" cy="34" r="29" fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-emerald-500" strokeDasharray={182.2} strokeDashoffset={182.2 * 0.22} transform="rotate(-90 34 34)" />
            <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="fill-current text-xl font-bold">78</text>
          </svg>
        </div>
        <div className="mt-6 space-y-3.5">
          {dims.map(([k, v]) => (
            <div key={k}>
              <div className="flex justify-between text-sm">
                <span>{k}</span>
                <span className={cx("tabular-nums", v >= 75 ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300")}>{v}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div className={cx("h-full rounded-full", v >= 75 ? "bg-emerald-500" : "bg-amber-500")} style={{ width: `${v}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute -bottom-6 -left-4 flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-lg sm:-left-8 dark:border-zinc-800 dark:bg-ink">
        <span className="grid size-9 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300">
          <Icon name="verified" filled />
        </span>
        <div>
          <p className="text-xs text-zinc-500">Resume ATS score</p>
          <p className="font-semibold tabular-nums">91 / 100</p>
        </div>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, body, dark }: { icon: string; title: string; body: string; dark?: boolean }) {
  return (
    <div className={cx("rounded-2xl border p-6", dark ? "border-white/10 bg-white/[0.03]" : "border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-ink")}>
      <span className={cx("grid size-10 place-items-center rounded-lg", dark ? "bg-brand-500/20 text-brand-200" : "bg-brand-50 text-brand-600 dark:bg-brand-900/50 dark:text-brand-200")}>
        <Icon name={icon} />
      </span>
      <h3 className="mt-5 font-semibold">{title}</h3>
      <p className={cx("mt-2 text-sm leading-6", dark ? "text-zinc-400" : "text-zinc-600 dark:text-zinc-400")}>{body}</p>
    </div>
  );
}

export function Landing() {
  return (
    <div className="overflow-x-clip bg-zinc-50 dark:bg-zinc-950">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm text-zinc-600 md:flex dark:text-zinc-400">
            <a href="#seekers" className="hover:text-zinc-950 dark:hover:text-white">For job seekers</a>
            <a href="#hiring" className="hover:text-zinc-950 dark:hover:text-white">For interviewers</a>
            <a href="#how" className="hover:text-zinc-950 dark:hover:text-white">How it works</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <a href={href("/app")} className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 dark:bg-brand-200 dark:text-brand-950 dark:hover:bg-brand-100">
              Open app
            </a>
          </div>
        </div>
      </header>

      {/* hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-16 px-4 pt-14 pb-20 sm:px-6 sm:pt-20 lg:grid-cols-2">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 dark:border-brand-800 dark:bg-brand-900/40 dark:text-brand-200">
            <span className="size-1.5 rounded-full bg-emerald-500" /> Runs on your machine · no rate limits
          </span>
          <h1 className="mt-6 text-[2rem] leading-[2.4rem] font-bold tracking-[-0.03em] text-balance sm:text-5xl sm:leading-[3.5rem]">
            Interview-ready on one side. Hire-ready on the other.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-400">
            ShadowMe is a private AI workspace for both sides of the interview table. Polish your resume and practise realistic mock interviews, or screen candidates and run structured evaluations, with the AI running locally on your computer.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={href("/app")} className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-600 dark:bg-brand-200 dark:text-brand-950 dark:hover:bg-brand-100">
              I'm looking for a job <Icon name="arrow_forward" className="text-lg" />
            </a>
            <a href={href("/hire")} className="rounded-lg border border-zinc-300 bg-white px-5 py-3 text-sm font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:bg-ink dark:hover:bg-zinc-900">
              I'm hiring
            </a>
          </div>
          <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-zinc-200 pt-6 dark:border-zinc-800">
            {[
              ["₹0", "API costs"],
              ["∞", "AI requests"],
              ["100%", "Local AI"],
            ].map(([v, k]) => (
              <div key={k}>
                <dt className="text-2xl font-semibold tabular-nums">{v}</dt>
                <dd className="text-sm text-zinc-500">{k}</dd>
              </div>
            ))}
          </dl>
        </div>
        <PreviewCard />
      </section>

      {/* seekers */}
      <section id="seekers" className="scroll-mt-16 border-t border-zinc-200 bg-white py-20 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight">For job seekers</h2>
          <p className="mt-3 max-w-2xl text-zinc-600 dark:text-zinc-400">Everything you need to go from a draft resume to a confident interview, without sending your resume to a third-party AI service.</p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SEEKER_FEATURES.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </div>
        </div>
      </section>

      {/* hiring */}
      <section id="hiring" className="scroll-mt-16 bg-zinc-950 py-20 text-white dark:border-y dark:border-zinc-800 dark:bg-black">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight">Structured, fair, fast hiring</h2>
          <p className="mt-3 max-w-2xl text-zinc-400">Run bias-aware candidate evaluations against explicit role requirements. The AI is instructed to ignore protected characteristics, and applicant resumes stay on your own hardware.</p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HIRE_FEATURES.map((f) => (
              <FeatureCard key={f.title} {...f} dark />
            ))}
          </div>
          <a href={href("/hire")} className="mt-10 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200">
            Open the hiring workspace <Icon name="arrow_forward" className="text-lg" />
          </a>
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="scroll-mt-16 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight">How it works</h2>
          <p className="mt-3 text-zinc-600 dark:text-zinc-400">No API keys, no subscriptions.</p>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              ["Install the free AI engine", <>Install Ollama and run <code className="rounded bg-zinc-100 px-1 font-mono text-xs dark:bg-zinc-800">ollama pull gemma3:4b</code> once. Works on Windows, macOS and Linux.</>],
              ["Upload a resume", "Drop in your own resume, or a batch of candidate PDFs, Word files or text files."],
              ["Practise or assess", "Run mock interviews with instant feedback reports, or screen and score candidates side by side."],
            ].map(([t, b], i) => (
              <li key={i} className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-ink">
                <span className="grid size-8 place-items-center rounded-full bg-brand-50 text-sm font-semibold text-brand-600 dark:bg-brand-900/50 dark:text-brand-200">{i + 1}</span>
                <h3 className="mt-4 font-semibold">{t}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{b}</p>
              </li>
            ))}
          </ol>

          <div className="mt-14 flex flex-col gap-6 rounded-3xl bg-gradient-to-br from-brand-500 to-violet-brand p-8 text-white sm:p-12 md:flex-row md:items-center md:justify-between">
            <div>
              <h3 className="text-2xl font-semibold sm:text-3xl">Private by design</h3>
              <p className="mt-3 max-w-xl text-brand-50">Resumes, interview transcripts and candidate evaluations are processed by the AI on your computer and saved there too.</p>
              <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
                {["No account needed", "AI runs offline", "Data saved on your computer"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <Icon name="check" className="text-lg" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <a href={href("/app")} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">
              Get started <Icon name="arrow_forward" className="text-lg" />
            </a>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-200 py-8 text-sm text-zinc-500 dark:border-zinc-800">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <Logo className="text-base text-zinc-950 dark:text-white" />
          <p>AI feedback is guidance, not a guarantee. Always review important decisions yourself.</p>
        </div>
      </footer>
    </div>
  );
}
