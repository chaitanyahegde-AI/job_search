import { useEffect, useRef, useState, type ReactNode } from "react";
import { Logo } from "../components/Logo";
import { href } from "../router";
import { Icon, ThemeToggle, cx } from "../components/ui";
import { useApp } from "../state";

// ---------- helpers ----------

/** Fades children up when they scroll into view. */
function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) return el.classList.add("in");
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add("in");
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={cx("reveal", className)} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function Ring({ value, size = 56, stroke = 5, className }: { value: number; size?: number; stroke?: number; className?: string }) {
  const r = size / 2 - stroke;
  const c = 2 * Math.PI * r;
  const color = value >= 75 ? "stroke-emerald-500" : value >= 50 ? "stroke-amber-500" : "stroke-red-500";
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={cx("shrink-0", className)} aria-label={`Score ${value}`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-zinc-200 dark:stroke-zinc-800" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" className={color} strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="fill-current font-semibold tabular-nums" fontSize={size / 3.4}>
        {value}
      </text>
    </svg>
  );
}

function Bar({ label, value }: { label: string; value: number }) {
  const tone = value >= 75 ? ["bg-emerald-500", "text-emerald-700 dark:text-emerald-300"] : ["bg-amber-500", "text-amber-700 dark:text-amber-300"];
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="text-zinc-600 dark:text-zinc-400">{label}</span>
        <span className={cx("font-medium tabular-nums", tone[1])}>{value}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className={cx("h-full rounded-full", tone[0])} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

const surface = "rounded-2xl border border-zinc-200/80 bg-white/90 shadow-[0_24px_48px_-16px_rgba(9,9,11,0.18)] backdrop-blur dark:border-zinc-800 dark:bg-ink/90 dark:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.6)]";

// ---------- hero visual ----------

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[540px] pt-16 pb-4 sm:px-4 sm:pb-20 lg:mr-0">
      {/* main: live interview */}
      <div className={cx(surface, "relative z-10 overflow-hidden")}>
        <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-400 opacity-60" />
              <span className="relative inline-flex size-2.5 rounded-full bg-red-500" />
            </span>
            Live mock interview
          </div>
          <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-900/50 dark:text-brand-200">Question 3 / 5</span>
        </div>
        <div className="space-y-4 p-5 pb-6 sm:pb-20">
          <div className="flex gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-violet-brand text-[11px] font-semibold text-white">AI</span>
            <p className="rounded-2xl rounded-tl-sm bg-zinc-100 px-4 py-2.5 text-sm leading-6 dark:bg-zinc-800">
              Walk me through a time you made a slow API fast. What did you measure first?
            </p>
          </div>
          <div className="flex flex-row-reverse gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-zinc-200 text-[11px] font-semibold dark:bg-zinc-700">You</span>
            <p className="rounded-2xl rounded-tr-sm bg-brand-500 px-4 py-2.5 text-sm leading-6 text-white">
              I profiled p95 latency first, found an N+1 query, and added a cache, which took it from 420 to 68 ms
              <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-blink bg-white/80" />
            </p>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950">
            <span className="flex items-center gap-2 text-xs font-medium text-red-600 dark:text-red-400">
              <Icon name="mic" className="text-base" /> Listening…
            </span>
            <span className="flex items-end gap-0.5" aria-hidden>
              {[6, 12, 8, 14, 5, 10, 7].map((h, i) => (
                <span key={i} className="w-1 animate-pulse rounded-full bg-brand-400" style={{ height: h, animationDelay: `${i * 120}ms` }} />
              ))}
            </span>
          </div>
        </div>
      </div>

      {/* floating: report */}
      <div className={cx(surface, "absolute right-0 bottom-0 z-20 hidden w-60 animate-float p-4 sm:block lg:-right-6")}>
        <div className="flex items-center gap-3">
          <Ring value={78} size={52} />
          <div>
            <p className="text-xs text-zinc-500">Interview score</p>
            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Strong performance</p>
          </div>
        </div>
        <div className="mt-3 space-y-2">
          <Bar label="Communication" value={82} />
          <Bar label="Structure" value={71} />
        </div>
      </div>

      {/* floating: ATS chip */}
      <div className={cx(surface, "absolute top-0 right-6 z-20 flex animate-float-slow items-center gap-3 px-4 py-3")}>
        <span className="grid size-9 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300">
          <Icon name="verified" filled />
        </span>
        <div>
          <p className="text-xs text-zinc-500">Resume ATS score</p>
          <p className="font-semibold tabular-nums">91 / 100</p>
        </div>
      </div>

      {/* floating: candidate chip */}
      <div className={cx(surface, "absolute bottom-6 left-0 z-20 hidden items-center gap-3 px-4 py-3 md:flex lg:-left-6")} style={{ animation: "float 7s ease-in-out 1s infinite" }}>
        <span className="grid size-9 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700 dark:bg-brand-900/50 dark:text-brand-200">AR</span>
        <div>
          <p className="text-xs text-zinc-500">Candidate fit</p>
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            84 <span className="rounded-full bg-emerald-50 px-1.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">strong yes</span>
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------- feature showcase ----------

type Feature = { icon: string; title: string; body: string; visual: ReactNode; wide?: boolean };

const chip = "rounded-full px-2 py-0.5 text-[11px] font-medium";

const SEEKER: Feature[] = [
  {
    icon: "record_voice_over",
    title: "AI mock interviews",
    body: "An AI interviewer asks one tailored question at a time. Answer by voice or text, then get a scored report with stronger example answers.",
    wide: true,
    visual: (
      <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <Ring value={78} size={56} />
          <div className="text-xs">
            <p className="text-zinc-500">Overall</p>
            <p className="font-semibold text-emerald-700 dark:text-emerald-300">Strong</p>
          </div>
        </div>
        <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <Bar label="Depth" value={79} />
          <Bar label="Structure" value={68} />
          <Bar label="Confidence" value={81} />
        </div>
      </div>
    ),
  },
  {
    icon: "description",
    title: "Resume studio",
    body: "ATS score, section feedback and truthful bullet rewrites.",
    visual: (
      <div className="space-y-2 rounded-xl border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
        <p className="text-zinc-400 line-through">Worked on caching for webhooks.</p>
        <p className="font-medium">Built write-through caching for merchant webhooks, cutting p99 from 420 ms to 68 ms.</p>
      </div>
    ),
  },
  {
    icon: "analytics",
    title: "Job-fit analysis",
    body: "Paste any job description and see your match and missing keywords.",
    visual: (
      <div className="flex flex-wrap gap-1.5">
        {["Kubernetes", "gRPC", "CI/CD", "Terraform"].map((k) => (
          <span key={k} className={cx(chip, "bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-200")}>
            + {k}
          </span>
        ))}
      </div>
    ),
  },
  {
    icon: "view_kanban",
    title: "Application tracker",
    body: "A calm board from saved to offer, with AI next-step suggestions.",
    visual: (
      <div className="flex gap-1.5">
        {[
          ["Saved", "bg-zinc-400", 3],
          ["Applied", "bg-brand-500", 5],
          ["Interview", "bg-amber-500", 2],
          ["Offer", "bg-emerald-500", 1],
        ].map(([l, c, n]) => (
          <div key={l as string} className="flex-1 rounded-lg border border-zinc-200 bg-white p-2 text-center dark:border-zinc-800 dark:bg-zinc-950">
            <span className={cx("mx-auto block size-1.5 rounded-full", c as string)} />
            <p className="mt-1 text-sm font-semibold tabular-nums">{n}</p>
            <p className="text-[10px] text-zinc-500">{l}</p>
          </div>
        ))}
      </div>
    ),
  },
  {
    icon: "psychology",
    title: "AI coach",
    body: "A coach that knows your resume, applications and interview history.",
    visual: (
      <p className="rounded-xl rounded-tl-sm bg-zinc-100 px-3 py-2 text-xs leading-5 dark:bg-zinc-800">
        Prioritise the Razorpay role this week: your fit is 82 and it's been 9 days since you applied. Send a short follow-up.
      </p>
    ),
  },
];

const HIRING: Feature[] = [
  {
    icon: "fact_check",
    title: "Bulk resume screening",
    body: "Drop a stack of resumes. Each candidate is scored against your role, with evidence for every must-have.",
    wide: true,
    visual: (
      <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white text-xs dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
        {[
          ["AR", "Ananya Rao", "strong yes", 84],
          ["KN", "Karthik Nair", "maybe", 64],
          ["VS", "Vikram Shah", "no", 41],
        ].map(([i, n, r, s]) => (
          <div key={n as string} className="flex items-center gap-3 px-3 py-2">
            <span className="grid size-7 place-items-center rounded-full bg-brand-50 text-[10px] font-semibold text-brand-700 dark:bg-brand-900/50 dark:text-brand-200">{i}</span>
            <span className="flex-1 font-medium">{n}</span>
            <span className={cx(chip, r === "strong yes" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : r === "maybe" ? "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300" : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300")}>{r}</span>
            <span className="w-6 text-right font-semibold tabular-nums">{s}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    icon: "quiz",
    title: "Tailored interview kits",
    body: "Questions built from each resume, with look-fors and red flags.",
    visual: (
      <div className="space-y-1.5 rounded-xl border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
        <p className="font-medium">Q2. How did you make webhook retries idempotent?</p>
        <p className="text-emerald-700 dark:text-emerald-300">Look for: idempotency keys, dedupe store</p>
        <p className="text-red-700 dark:text-red-300">Red flag: "we just retry"</p>
      </div>
    ),
  },
  {
    icon: "rate_review",
    title: "Live answer scoring",
    body: "Jot notes as they answer; get a score and the best follow-up.",
    visual: (
      <div className="flex items-start gap-2 rounded-xl border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
        <span className={cx(chip, "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300")}>81</span>
        <p className="text-brand-600 dark:text-brand-300">Follow up: "What would you change at 10× traffic?"</p>
      </div>
    ),
  },
  {
    icon: "gavel",
    title: "Hiring recommendation",
    body: "Screening and interview evidence in one clear, bias-aware write-up.",
    visual: (
      <div className="flex items-center gap-2 text-xs">
        <span className={cx(chip, "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300")}>hire</span>
        <span className="text-zinc-500">2 risks · 3 next steps</span>
      </div>
    ),
  },
  {
    icon: "shield_person",
    title: "Fair by default",
    body: "The AI is told to ignore protected characteristics and judge only job-relevant evidence.",
    visual: (
      <div className="flex flex-wrap gap-1.5">
        {["Evidence-based", "Structured", "Consistent"].map((k) => (
          <span key={k} className={cx(chip, "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300")}>
            {k}
          </span>
        ))}
      </div>
    ),
  },
];

function Showcase() {
  const [tab, setTab] = useState<"seeker" | "hire">("seeker");
  const items = tab === "seeker" ? SEEKER : HIRING;
  return (
    <section id="features" className="scroll-mt-16 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-brand-600 dark:text-brand-300">One workspace, two sides</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Everything for the interview, whichever chair you're in</h2>
          <div className="mt-8 inline-grid grid-cols-2 gap-1 rounded-full border border-zinc-200 bg-white p-1 text-sm font-medium shadow-sm dark:border-zinc-800 dark:bg-ink">
            {(
              [
                ["seeker", "For job seekers", "person_search"],
                ["hire", "For interviewers", "groups"],
              ] as const
            ).map(([id, label, icon]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={cx("flex items-center justify-center gap-2 rounded-full px-4 py-2 transition", tab === id ? "bg-brand-700 text-white shadow-sm dark:bg-brand-200 dark:text-brand-950" : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white")}
              >
                <Icon name={icon} className="text-lg" />
                {label}
              </button>
            ))}
          </div>
        </Reveal>

        <div key={tab} className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {items.map((f, i) => (
            <Reveal key={f.title} delay={i * 70} className={cx(f.wide && "lg:col-span-2")}>
              <article className="group flex h-full flex-col rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_20px_40px_-16px_rgba(91,75,219,0.35)] dark:border-zinc-800 dark:bg-ink dark:hover:border-brand-800">
                <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-brand text-white shadow-[0_8px_16px_-6px_rgba(91,75,219,0.6)]">
                  <Icon name={f.icon} />
                </span>
                <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{f.body}</p>
                <div className="mt-6 rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-100 ring-inset dark:bg-zinc-950/60 dark:ring-zinc-800">{f.visual}</div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------- page ----------

function NavAccount() {
  const { user } = useApp();
  const initials = user?.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="flex items-center gap-2">
      <ThemeToggle />
      {user ? (
        <>
          <span className="hidden items-center gap-2 text-sm text-zinc-600 sm:flex dark:text-zinc-400" title={user.email}>
            <span className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-violet-brand text-xs font-semibold text-white">{initials}</span>
            {user.name.split(" ")[0]}
          </span>
          <a href={href("/app")} className="rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200">
            Open app
          </a>
        </>
      ) : (
        <>
          <a href={href("/login")} className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 sm:block dark:text-zinc-300 dark:hover:bg-zinc-800">
            Log in
          </a>
          <a href={href("/signup")} className="rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200">
            Get started
          </a>
        </>
      )}
    </div>
  );
}

const ROLES = ["Backend Engineer", "Frontend Developer", "Data Analyst", "ML Engineer", "Product Manager", "DevOps Engineer", "UX Designer", "Data Scientist", "Full-stack Developer", "QA Engineer", "Mobile Developer", "Business Analyst"];

const FAQ = [
  ["Is it really free?", "Yes. The AI runs on your own computer through Ollama, which is free. There are no API keys, subscriptions or per-request charges, and no rate limits."],
  ["What kind of computer do I need?", "About 8 GB of RAM is enough for the default model (gemma3:4b). With 16 GB or a graphics card you can switch to a larger model for sharper feedback. Answers take roughly 10–60 seconds on a typical laptop."],
  ["Does my data leave my computer?", "Resumes, transcripts and evaluations are processed by the local AI and saved on your machine. Voice answers use your browser's speech recognition (Chrome or Edge), which may use the browser's online service. Typing works fully offline. If you add an optional cloud API key for live web search, Find jobs and Company research send your profile to that provider."],
  ["Do I need an account?", "You create a free account on your own copy of ShadowMe, so your resume, interviews and practice history are yours alone. It's stored on your computer, not on a server somewhere."],
  ["Can it search for live job postings?", "Offline, Find jobs gives you ready-made LinkedIn, Indeed and Google Jobs searches. Add an optional cloud API key and it searches the live web instead."],
  ["Can recruiters rely on its scores?", "Treat them as structured, evidence-linked guidance. The AI is instructed to ignore protected characteristics, but a person should always make the final hiring decision."],
];

export function Landing() {
  return (
    <div className="overflow-x-clip bg-white text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
      {/* nav */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-white/75 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-zinc-950/75">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm text-zinc-600 md:flex dark:text-zinc-400">
            <a href="#features" className="hover:text-zinc-950 dark:hover:text-white">Features</a>
            <a href="#how" className="hover:text-zinc-950 dark:hover:text-white">How it works</a>
            <a href="#privacy" className="hover:text-zinc-950 dark:hover:text-white">Privacy</a>
            <a href="#faq" className="hover:text-zinc-950 dark:hover:text-white">FAQ</a>
          </nav>
          <NavAccount />
        </div>
      </header>

      {/* hero */}
      <section className="relative isolate">
        <div className="dot-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,black,transparent)]" />
        <div className="absolute -top-40 left-1/2 -z-10 h-[520px] w-[820px] -translate-x-1/2 animate-glow rounded-full bg-gradient-to-tr from-brand-400/30 via-violet-brand/20 to-sky-300/20 blur-3xl dark:from-brand-600/30 dark:via-violet-brand/20 dark:to-sky-500/10" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-16 pb-20 sm:px-6 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
          <div>
            <Reveal>
              <a href="#how" className="group inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/70 py-1 pr-3 pl-1 text-xs font-medium text-brand-700 shadow-sm backdrop-blur hover:border-brand-300 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-200">
                <span className="rounded-full bg-brand-700 px-2 py-0.5 text-white dark:bg-brand-200 dark:text-brand-950">New</span>
                Runs on your machine · no rate limits
                <Icon name="arrow_forward" className="text-sm transition group-hover:translate-x-0.5" />
              </a>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="mt-6 text-[2.5rem] leading-[1.05] font-bold tracking-[-0.035em] text-balance sm:text-6xl lg:text-[4.25rem]">
                Interview-ready on one side.{" "}
                <span className="bg-gradient-to-r from-brand-600 via-violet-brand to-fuchsia-500 bg-clip-text text-transparent dark:from-brand-300 dark:via-violet-300 dark:to-fuchsia-300">Hire-ready</span> on the other.
              </h1>
            </Reveal>
            <Reveal delay={160}>
              <p className="mt-6 max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
                A private AI workspace for both sides of the interview table. Rehearse with an AI interviewer and sharpen your resume, or screen candidates and run structured interviews, all on an AI that runs on your own computer.
              </p>
            </Reveal>
            <Reveal delay={240}>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <a href={href("/app")} className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-brand-500 to-brand-700 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_10px_30px_-8px_rgba(91,75,219,0.7),inset_0_1px_0_rgba(255,255,255,0.2)] transition hover:shadow-[0_14px_36px_-8px_rgba(91,75,219,0.85),inset_0_1px_0_rgba(255,255,255,0.2)]">
                  I'm looking for a job
                  <Icon name="arrow_forward" className="text-lg transition group-hover:translate-x-0.5" />
                </a>
                <a href={href("/hire")} className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white/80 px-6 py-3.5 text-sm font-semibold backdrop-blur transition hover:border-zinc-400 hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/60 dark:hover:border-zinc-600">
                  <Icon name="groups" className="text-lg" />
                  I'm hiring
                </a>
              </div>
            </Reveal>
            <Reveal delay={320}>
              <dl className="mt-12 grid max-w-lg grid-cols-3 divide-x divide-zinc-200 dark:divide-zinc-800">
                {[
                  ["₹0", "API costs"],
                  ["∞", "AI requests"],
                  ["100%", "Local AI"],
                ].map(([v, k], i) => (
                  <div key={k} className={cx(i > 0 && "pl-6")}>
                    <dt className="text-3xl font-semibold tracking-tight tabular-nums">{v}</dt>
                    <dd className="mt-1 text-sm text-zinc-500">{k}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
          <Reveal delay={200}>
            <HeroVisual />
          </Reveal>
        </div>
      </section>

      {/* roles ribbon */}
      <section className="border-y border-zinc-200 bg-zinc-50/80 py-5 dark:border-zinc-800 dark:bg-ink/60" aria-label="Roles you can practise for">
        <div className="flex items-center gap-6">
          <p className="hidden shrink-0 pl-6 text-sm font-medium text-zinc-500 sm:block lg:pl-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))]">Practise for any role</p>
          <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
            <div className="flex w-max animate-marquee gap-3 hover:[animation-play-state:paused]">
              {[...ROLES, ...ROLES].map((r, i) => (
                <span key={i} className="rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-sm whitespace-nowrap text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                  {r}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Showcase />

      {/* how it works */}
      <section id="how" className="scroll-mt-16 border-t border-zinc-200 bg-zinc-50 py-24 dark:border-zinc-800 dark:bg-ink/40">
        <div className="mx-auto grid max-w-6xl gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <p className="text-sm font-semibold text-brand-600 dark:text-brand-300">How it works</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Set up once. Practise forever.</h2>
            <ol className="mt-10 space-y-8">
              {[
                ["download", "Install the free AI engine", "Get Ollama for Windows, macOS or Linux and download a model once."],
                ["upload_file", "Upload a resume", "Your own, or a batch of candidate PDFs, Word or text files."],
                ["insights", "Practise or assess", "Run mock interviews, screen candidates and get scored, actionable reports."],
              ].map(([icon, t, b], i) => (
                <li key={t} className="relative flex gap-5">
                  {i < 2 && <span className="absolute top-12 left-5 h-[calc(100%-1rem)] w-px bg-gradient-to-b from-brand-300 to-transparent dark:from-brand-700" />}
                  <span className="grid size-10 shrink-0 place-items-center rounded-full border border-brand-200 bg-white text-brand-600 shadow-sm dark:border-brand-800 dark:bg-zinc-950 dark:text-brand-300">
                    <Icon name={icon} />
                  </span>
                  <div>
                    <h3 className="font-semibold">
                      <span className="mr-2 text-zinc-400 tabular-nums">0{i + 1}</span>
                      {t}
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{b}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Reveal>
          <Reveal delay={120}>
            <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 font-mono text-sm text-zinc-300 shadow-[0_30px_60px_-20px_rgba(9,9,11,0.5)]">
              <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-3">
                <span className="size-3 rounded-full bg-red-500/80" />
                <span className="size-3 rounded-full bg-amber-500/80" />
                <span className="size-3 rounded-full bg-emerald-500/80" />
                <span className="ml-3 text-xs text-zinc-500">Terminal</span>
              </div>
              <div className="space-y-3 p-5 leading-6">
                <p>
                  <span className="text-brand-300">$</span> ollama pull gemma3:4b
                </p>
                <p className="text-zinc-500">pulling manifest… success</p>
                <p>
                  <span className="text-brand-300">$</span> npm install && npm run dev
                </p>
                <p className="text-emerald-400">✓ ShadowMe API on http://localhost:8787</p>
                <p className="text-zinc-500">AI: ollama / gemma3:4b · unlimited</p>
                <p>
                  <span className="text-brand-300">➜</span> Local: <span className="text-white underline decoration-zinc-600">http://localhost:5173</span>
                  <span className="ml-1 inline-block h-4 w-2 translate-y-0.5 animate-blink bg-zinc-300" />
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* privacy */}
      <section id="privacy" className="scroll-mt-16 py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <div className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-violet-brand px-8 py-14 text-white shadow-[0_30px_60px_-20px_rgba(66,46,194,0.6)] sm:px-14">
              <div className="dot-grid absolute inset-0 -z-10 opacity-40 [mask-image:linear-gradient(to_left,black,transparent)] invert" />
              <div className="absolute -top-24 -right-24 -z-10 size-72 rounded-full bg-fuchsia-400/30 blur-3xl" />
              <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-center">
                <div>
                  <span className="grid size-12 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
                    <Icon name="lock" className="text-2xl" />
                  </span>
                  <h2 className="mt-6 text-3xl font-semibold tracking-tight sm:text-4xl">Private by design</h2>
                  <p className="mt-4 max-w-xl text-lg leading-8 text-brand-50/90">Resumes, interview transcripts and candidate evaluations are processed by the AI on your computer and saved there too. No account, no uploads to an AI company.</p>
                </div>
                <ul className="space-y-3">
                  {[
                    ["person_off", "No account needed"],
                    ["wifi_off", "AI runs offline"],
                    ["hard_drive", "Data saved on your computer"],
                    ["all_inclusive", "No usage limits"],
                  ].map(([icon, t]) => (
                    <li key={t} className="flex items-center gap-3 rounded-xl bg-white/10 px-4 py-3 ring-1 ring-white/15 backdrop-blur">
                      <Icon name={icon} />
                      <span className="font-medium">{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* faq */}
      <section id="faq" className="scroll-mt-16 pb-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <Reveal className="text-center">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Questions, answered</h2>
          </Reveal>
          <div className="mt-10 space-y-3">
            {FAQ.map(([q, a], i) => (
              <Reveal key={q} delay={i * 50}>
                <details className="group rounded-2xl border border-zinc-200 bg-white px-5 shadow-sm open:shadow-md dark:border-zinc-800 dark:bg-ink">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium">
                    {q}
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-zinc-100 transition group-open:rotate-45 dark:bg-zinc-800">
                      <Icon name="add" className="text-lg" />
                    </span>
                  </summary>
                  <p className="pb-5 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* final cta */}
      <section className="border-t border-zinc-200 dark:border-zinc-800">
        <div className="relative isolate mx-auto max-w-6xl px-4 py-24 text-center sm:px-6">
          <div className="absolute inset-x-0 top-0 -z-10 mx-auto h-64 max-w-2xl rounded-full bg-gradient-to-r from-brand-400/20 via-violet-brand/20 to-fuchsia-400/20 blur-3xl" />
          <Reveal>
            <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">Walk into your next interview already warmed up.</h2>
            <p className="mx-auto mt-5 max-w-xl text-lg text-zinc-600 dark:text-zinc-400">Free, private and unlimited. Your first mock interview is a couple of minutes away.</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <a href={href("/app/interview")} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-brand-500 to-brand-700 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_10px_30px_-8px_rgba(91,75,219,0.7),inset_0_1px_0_rgba(255,255,255,0.2)]">
                <Icon name="mic" className="text-lg" /> Start a mock interview
              </a>
              <a href={href("/hire")} className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-6 py-3.5 text-sm font-semibold hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900">
                Open hiring workspace
              </a>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="border-t border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-ink/40">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-3 max-w-sm text-sm leading-6 text-zinc-500">A private AI workspace for job seekers and interviewers, running on your own computer.</p>
          </div>
          <div>
            <p className="text-sm font-semibold">Job seekers</p>
            <ul className="mt-3 space-y-2 text-sm text-zinc-500">
              <li><a className="hover:text-zinc-950 dark:hover:text-white" href={href("/app/resume")}>Resume studio</a></li>
              <li><a className="hover:text-zinc-950 dark:hover:text-white" href={href("/app/interview")}>AI interviews</a></li>
              <li><a className="hover:text-zinc-950 dark:hover:text-white" href={href("/app/practice")}>Coding practice</a></li>
              <li><a className="hover:text-zinc-950 dark:hover:text-white" href={href("/app/pipeline")}>Applications</a></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold">Interviewers</p>
            <ul className="mt-3 space-y-2 text-sm text-zinc-500">
              <li><a className="hover:text-zinc-950 dark:hover:text-white" href={href("/hire")}>Open roles</a></li>
              <li><a className="hover:text-zinc-950 dark:hover:text-white" href="#features">Screening & kits</a></li>
              <li><a className="hover:text-zinc-950 dark:hover:text-white" href="#faq">FAQ</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-zinc-200 py-6 text-center text-xs text-zinc-500 dark:border-zinc-800">AI feedback is guidance, not a guarantee. Always review important decisions yourself.</div>
      </footer>
    </div>
  );
}
