import { z } from "zod";
import type { Job, MatchAnalysis, Profile } from "./store.js";
import { AIError, type ChatMessage, type Emit, type Provider } from "./providers/types.js";
import { createClaude, claudeErrorMessage } from "./providers/claude.js";
import { createGrok, grokErrorMessage } from "./providers/grok.js";
import { createGemini, geminiErrorMessage } from "./providers/gemini.js";

export { AIError, type Emit, type StreamEvent } from "./providers/types.js";

// Provider: AI_PROVIDER=gemini|grok|claude. If unset, use whichever key is
// present (Claude, then Gemini, then Grok).
type ProviderId = Provider["id"];
const KEYS: Record<ProviderId, boolean> = {
  claude: !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN),
  gemini: !!process.env.GEMINI_API_KEY,
  grok: !!process.env.XAI_API_KEY,
};
const requested = process.env.AI_PROVIDER?.toLowerCase();
export const PROVIDER: ProviderId =
  requested === "claude" || requested === "gemini" || requested === "grok"
    ? requested
    : (["claude", "gemini", "grok"] as const).find((p) => KEYS[p]) ?? "claude";

export const MODEL = {
  claude: process.env.CLAUDE_MODEL ?? "claude-opus-5-5",
  gemini: process.env.GEMINI_MODEL ?? "gemini-3.8-flash",
  grok: process.env.GROK_MODEL ?? "grok-4-1-fast-reasoning",
}[PROVIDER];

// Demo mode returns canned data so the UI works without credentials.
// Set DEMO_MODE=0 to force live mode (e.g. when using an `ant auth login` profile).
export const DEMO = process.env.DEMO_MODE === "1" || (process.env.DEMO_MODE !== "0" && !KEYS[PROVIDER]);

const ai: Provider = DEMO
  ? (null as unknown as Provider)
  : { claude: createClaude, gemini: createGemini, grok: createGrok }[PROVIDER](MODEL);

export function providerErrorMessage(err: unknown) {
  return claudeErrorMessage(err) ?? geminiErrorMessage(err) ?? grokErrorMessage(err);
}

// ---------- context builders ----------

function profileBlock(p: Profile) {
  return [
    `<candidate_profile>`,
    `Name: ${p.name || "(not set)"}`,
    `Headline: ${p.headline || "(not set)"}`,
    `Target roles: ${p.targetRoles || "(not set)"}`,
    `Preferred locations: ${p.locations || "(not set)"}`,
    `Preferences / constraints: ${p.preferences || "(not set)"}`,
    `<resume>\n${p.resume || "(no resume provided)"}\n</resume>`,
    `</candidate_profile>`,
  ].join("\n");
}

function jobBlock(j: Job) {
  return [
    `<job id="${j.id}">`,
    `Title: ${j.title}`,
    `Company: ${j.company}`,
    j.location && `Location: ${j.location}`,
    j.salary && `Salary: ${j.salary}`,
    j.url && `URL: ${j.url}`,
    `Status: ${j.status}`,
    `<description>\n${j.description || "(no description pasted)"}\n</description>`,
    j.notes && `<notes>\n${j.notes}\n</notes>`,
    `</job>`,
  ]
    .filter(Boolean)
    .join("\n");
}

function pipelineSummary(jobs: Job[]) {
  if (!jobs.length) return "(no jobs tracked yet)";
  const today = new Date();
  return jobs
    .map((j) => {
      const days = Math.round((+today - +new Date(j.updatedAt)) / 86_400_000);
      const score = j.analysis ? `, match ${j.analysis.matchScore}/100` : "";
      return `- [${j.id}] ${j.title} @ ${j.company} — status: ${j.status}, last updated ${days}d ago${score}`;
    })
    .join("\n");
}

const COACH_SYSTEM = `You are a sharp, practical job-search strategist and career coach.
You give specific, honest advice grounded in the candidate's actual resume and the actual job text. You never invent experience the candidate doesn't have; when something is missing you say so and suggest how to close the gap or frame adjacent experience truthfully.
Prefer concrete actions, numbers and examples over generic encouragement. Keep formatting clean Markdown.`;

// ---------- match analysis (structured) ----------

const AnalysisSchema = z.object({
  matchScore: z.number().int().describe("0-100 fit between the candidate and this role"),
  verdict: z.string().describe("One or two sentence bottom line: apply / stretch / skip and why"),
  strengths: z.array(z.string()).describe("Where the candidate clearly matches the requirements, citing resume evidence"),
  gaps: z.array(z.string()).describe("Requirements the candidate does not clearly meet"),
  missingKeywords: z.array(z.string()).describe("Important keywords/skills from the posting absent from the resume"),
  resumeBullets: z.array(z.string()).describe("3-5 rewritten resume bullets tailored to this job, truthful to the resume"),
  interviewQuestions: z.array(z.string()).describe("Likely interview questions for this role, tailored to the candidate's gaps"),
  redFlags: z.array(z.string()).describe("Concerns about the posting itself (vagueness, scope creep, etc). Empty if none"),
  nextSteps: z.array(z.string()).describe("Concrete next actions for this application"),
});

export async function analyzeJob(profile: Profile, job: Job): Promise<MatchAnalysis> {
  if (DEMO) return { ...demo.analysis(job), analyzedAt: new Date().toISOString() };

  const out = await ai.structured({
    name: "job_fit_analysis",
    schema: AnalysisSchema,
    effort: "high",
    system: COACH_SYSTEM,
    prompt: `${profileBlock(profile)}\n\n${jobBlock(job)}\n\nAnalyze how well this candidate fits this job. Be calibrated: 85+ means a strong, interview-likely fit; below 50 means a long shot.`,
  });
  return { ...out, analyzedAt: new Date().toISOString() };
}

// ---------- AI suggestions across the whole search (structured) ----------

const SuggestionsSchema = z.object({
  summary: z.string().describe("2-3 sentence read on where the search stands"),
  nextActions: z
    .array(
      z.object({
        jobId: z.string().nullable().describe("The id of the related tracked job, or null"),
        title: z.string(),
        detail: z.string(),
        priority: z.enum(["high", "medium", "low"]),
      }),
    )
    .describe("The most valuable things to do this week, highest priority first"),
  roleIdeas: z
    .array(z.object({ title: z.string(), why: z.string() }))
    .describe("Adjacent or under-explored job titles the candidate should consider"),
  searchQueries: z.array(z.string()).describe("Ready-to-paste job board search queries"),
  skillsToBuild: z
    .array(z.object({ skill: z.string(), why: z.string(), howToStart: z.string() }))
    .describe("Skills that would most increase the candidate's hit rate"),
});
export type Suggestions = z.infer<typeof SuggestionsSchema>;

export async function suggest(profile: Profile, jobs: Job[]): Promise<Suggestions> {
  if (DEMO) return demo.suggestions(jobs);

  return ai.structured({
    name: "job_search_suggestions",
    schema: SuggestionsSchema,
    effort: "medium",
    system: COACH_SYSTEM,
    prompt: `Today is ${new Date().toDateString()}.\n\n${profileBlock(profile)}\n\n<pipeline>\n${pipelineSummary(jobs)}\n</pipeline>\n\nReview this job search and give personalised suggestions. Flag stale applications that need a follow-up, saved jobs worth applying to, and gaps in the strategy.`,
  });
}

// ---------- company research (streaming, web search) ----------

export async function researchCompany(
  profile: Profile,
  input: { company: string; role?: string; focus?: string },
  emit: Emit,
) {
  if (DEMO) return demo.stream(demo.research(input.company), emit, demo.sources(input.company));

  await ai.stream(
    {
      effort: "medium",
      webSearch: 6,
      system: `${COACH_SYSTEM}\nYou research companies for job seekers using web search. Prefer recent (last 12 months) and primary sources. Say clearly when information is uncertain or outdated.`,
      messages: [
        {
          role: "user",
          content: `${profileBlock(profile)}

Research **${input.company}**${input.role ? ` for a "${input.role}" application` : ""}.
${input.focus ? `Extra focus: ${input.focus}\n` : ""}
Write a concise briefing in Markdown with these sections:
## Snapshot (what they do, size, stage/funding or public, HQ)
## Recent news (last 12 months, with dates)
## Culture & work style (remote policy, reviews sentiment, values)
## Interview process (stages and what's known about them)
## Compensation signals (ranges for relevant roles if available)
## How this candidate should pitch themselves
## Smart questions to ask them`,
        },
      ],
    },
    emit,
  );
}

// ---------- job discovery (web search + structured report tool) ----------

const DiscoveredJob = z.object({
  title: z.string(),
  company: z.string(),
  location: z.string(),
  url: z.string().describe("Direct link to the posting"),
  salary: z.string().describe("Salary range if listed, else empty string"),
  summary: z.string().describe("1-2 sentence summary of the role"),
  whyFit: z.string().describe("Why it fits this candidate specifically"),
  fitScore: z.number().int().describe("Rough 0-100 fit estimate"),
});
const DiscoverResult = z.object({ jobs: z.array(DiscoveredJob) });
export type DiscoveredJob = z.infer<typeof DiscoveredJob>;

export async function discoverJobs(profile: Profile, query: string, emit: Emit) {
  if (DEMO) {
    emit({ type: "status", text: "Searching the web… (demo)" });
    emit({ type: "result", data: demo.discover(query) });
    return;
  }

  const res = await ai.stream(
    {
      effort: "medium",
      webSearch: 6,
      reportTool: {
        name: "report_jobs",
        description: "Submit the final list of job postings you found. Call this exactly once, at the end.",
        schema: DiscoverResult,
      },
      system: `${COACH_SYSTEM}\nYou find currently open job postings using web search. Only include postings you actually found in search results, with their real URLs. Prefer company career pages and major job boards; skip postings that look expired.`,
      messages: [
        {
          role: "user",
          content: `${profileBlock(profile)}\n\nSearch request: ${query || "Find roles that fit my profile and target roles."}\n\nFind up to 8 open postings that fit this candidate. When done, call the report_jobs tool once with the results. Don't write a long narrative.`,
        },
      ],
    },
    emit,
  );

  if (res.toolInput === undefined) {
    if (res.truncated) throw new AIError("The search response was cut off. Try a narrower query.");
    emit({ type: "result", data: { jobs: [] } });
    return;
  }
  // Tool input isn't guaranteed valid when streamed, so validate it.
  const parsed = DiscoverResult.safeParse(res.toolInput);
  if (!parsed.success) throw new AIError("The job list came back malformed. Try again.");
  emit({ type: "result", data: parsed.data });
}

// ---------- cover letter (streaming) ----------

export async function coverLetter(profile: Profile, job: Job, tone: string, emit: Emit) {
  if (DEMO) return demo.stream(demo.coverLetter(profile, job), emit);

  await ai.stream(
    {
      effort: "medium",
      system: `${COACH_SYSTEM}\nYou write cover letters that sound like a real, specific person — no clichés ("I am writing to express my interest"), no invented facts, under 350 words.`,
      messages: [
        {
          role: "user",
          content: `${profileBlock(profile)}\n\n${jobBlock(job)}${
            job.research ? `\n\n<company_research>\n${job.research.markdown}\n</company_research>` : ""
          }\n\nWrite a cover letter for this job. Tone: ${tone || "confident and warm"}. Output only the letter.`,
        },
      ],
    },
    emit,
  );
}

// ---------- coach chat (streaming, can search the web) ----------

export async function chat(profile: Profile, jobs: Job[], history: ChatMessage[], emit: Emit) {
  if (DEMO) return demo.stream(demo.chat(history.at(-1)?.content ?? ""), emit);

  await ai.stream(
    {
      effort: "medium",
      webSearch: 3,
      system: `${COACH_SYSTEM}\nUse web search only when the question needs current facts (salaries, company news, market trends).\n\n${profileBlock(profile)}\n\n<pipeline>\n${pipelineSummary(jobs)}\n</pipeline>`,
      messages: history,
    },
    emit,
  );
}

// ---------- demo data ----------

const demo = {
  async stream(text: string, emit: Emit, sources: { title: string; url: string }[] = []) {
    if (sources.length) emit({ type: "status", text: "Searching the web… (demo)" });
    for (const s of sources) emit({ type: "source", ...s });
    for (const chunk of text.match(/.{1,24}/gs) ?? []) {
      emit({ type: "text", text: chunk });
      await new Promise((r) => setTimeout(r, 12));
    }
  },
  analysis(job: Job): Omit<MatchAnalysis, "analyzedAt"> {
    return {
      matchScore: 74,
      verdict: `Solid fit for ${job.title} at ${job.company} — apply, but address the missing cloud experience up front. (Demo data: add an API key for real analysis.)`,
      strengths: ["Strong Python and ML fundamentals shown in projects", "Shipped end-to-end web apps", "Clear evidence of self-driven learning"],
      gaps: ["No production cloud (AWS/GCP) experience listed", "Limited evidence of working in a team codebase"],
      missingKeywords: ["Kubernetes", "CI/CD", "A/B testing"],
      resumeBullets: [
        "Built and deployed a protein-structure prediction pipeline in Python, cutting inference time by 40%",
        "Designed a recovery-companion web app used by 200+ users, owning frontend, backend and data model",
      ],
      interviewQuestions: ["Walk me through a model you took from notebook to production.", "How would you design a feature store for this product?"],
      redFlags: [],
      nextSteps: ["Tailor the summary line to the role", "Find a referral on LinkedIn", "Apply within 48 hours"],
    };
  },
  suggestions(jobs: Job[]): Suggestions {
    const stale = jobs.find((j) => j.status === "applied");
    return {
      summary: "Demo mode — add an API key (GEMINI_API_KEY, XAI_API_KEY or ANTHROPIC_API_KEY) to get real, personalised suggestions. Your pipeline is early; focus on volume of quality applications and referrals.",
      nextActions: [
        ...(stale ? [{ jobId: stale.id, title: `Follow up with ${stale.company}`, detail: "It's been a while since you applied. Send a short, specific follow-up to the recruiter.", priority: "high" as const }] : []),
        { jobId: null, title: "Finish your profile", detail: "Paste your full resume so suggestions can reference real experience.", priority: "high" },
        { jobId: null, title: "Add 5 target jobs", detail: "Use Discover to find postings and add the best ones to your pipeline.", priority: "medium" },
      ],
      roleIdeas: [
        { title: "ML Engineer (Applied)", why: "Your projects show end-to-end model building." },
        { title: "AI Product Engineer", why: "You build full apps around models, not just models." },
      ],
      searchQueries: ['"machine learning engineer" junior remote', '"AI engineer" new grad python'],
      skillsToBuild: [{ skill: "Cloud deployment (AWS or GCP)", why: "Appears in most ML job postings", howToStart: "Deploy one of your existing projects with Docker + Cloud Run this week." }],
    };
  },
  research: (company: string) =>
    `## Snapshot\n**${company}** — demo briefing. Add an API key to get a live, web-sourced report.\n\n## Recent news\n- Example: launched a new product line (date)\n\n## Culture & work style\nHybrid, engineering-led culture (demo).\n\n## Interview process\n1. Recruiter screen\n2. Technical interview\n3. Onsite / virtual loop\n\n## Compensation signals\nRanges vary by level — check levels.fyi.\n\n## How you should pitch yourself\nLead with shipped projects.\n\n## Smart questions to ask them\n- What does success look like in the first 90 days?`,
  sources: (company: string) => [
    { title: `${company} — Careers`, url: "https://example.com/careers" },
    { title: `${company} news`, url: "https://example.com/news" },
  ],
  discover: (query: string): { jobs: DiscoveredJob[] } => ({
    jobs: [
      { title: "Machine Learning Engineer", company: "Example Labs", location: "Remote", url: "https://example.com/jobs/1", salary: "$120k–$150k", summary: `Demo result for "${query}". Build and ship ML features.`, whyFit: "Matches your Python + ML project experience.", fitScore: 78 },
      { title: "AI Engineer, New Grad", company: "Sample AI", location: "Bengaluru, India", url: "https://example.com/jobs/2", salary: "", summary: "Work on LLM-powered product features.", whyFit: "You've built several AI apps end to end.", fitScore: 72 },
    ],
  }),
  coverLetter: (p: Profile, j: Job) =>
    `Dear ${j.company} hiring team,\n\n(Demo cover letter — add an API key for a real one.)\n\nI'd love to bring my experience building end-to-end AI applications to the ${j.title} role...\n\nBest,\n${p.name || "Your Name"}`,
  chat: (q: string) => `**Demo mode** — you asked: _${q}_\n\nAdd \`GEMINI_API_KEY\` (or another provider's key) to \`.env\` and restart to chat with the real coach.`,
};
