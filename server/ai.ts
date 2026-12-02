import { z } from "zod";
import type {
  Candidate,
  InterviewKit,
  InterviewReport,
  InterviewSession,
  Job,
  MatchAnalysis,
  PracticeProblem,
  Profile,
  ResumeReview,
  Role,
  ScoredAnswer,
  Screening,
} from "./store.js";
import { AIError, type ChatMessage, type Emit, type Provider } from "./providers/types.js";
import { createOllama, ollamaErrorMessage } from "./providers/ollama.js";
import { createClaude, claudeErrorMessage } from "./providers/claude.js";
import { createGrok, grokErrorMessage } from "./providers/grok.js";
import { createGemini, geminiErrorMessage } from "./providers/gemini.js";

export { AIError, type Emit, type StreamEvent } from "./providers/types.js";

// ---------- engine selection ----------
// The main engine is local Ollama (free, unlimited) unless AI_PROVIDER says
// otherwise. If a cloud key is present it's used only for the features that
// need live web search (company research, job discovery).

type ProviderId = Provider["id"];
const CLOUD_KEYS = {
  claude: !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN),
  gemini: !!process.env.GEMINI_API_KEY,
  grok: !!process.env.XAI_API_KEY,
};
const MODELS: Record<ProviderId, string> = {
  ollama: process.env.OLLAMA_MODEL ?? "gemma3:4b",
  claude: process.env.CLAUDE_MODEL ?? "claude-opus-5-5",
  gemini: process.env.GEMINI_MODEL ?? "gemini-3.8-flash",
  grok: process.env.GROK_MODEL ?? "grok-4-1-fast-reasoning",
};
const FACTORIES: Record<ProviderId, (model: string) => Provider> = {
  ollama: createOllama,
  claude: createClaude,
  gemini: createGemini,
  grok: createGrok,
};

const requested = process.env.AI_PROVIDER?.toLowerCase() as ProviderId | undefined;
const primaryId: ProviderId = requested && requested in FACTORIES ? requested : "ollama";
const ai = FACTORIES[primaryId](MODELS[primaryId]);

const webId = ai.webSearch ? primaryId : (["claude", "gemini", "grok"] as const).find((p) => CLOUD_KEYS[p]);
const web: Provider | null = webId ? (webId === primaryId ? ai : FACTORIES[webId](MODELS[webId])) : null;

export const engine = {
  provider: ai.id,
  model: ai.model,
  local: ai.id === "ollama",
  webProvider: web?.id ?? null,
};

export function providerErrorMessage(err: unknown) {
  return (
    ollamaErrorMessage(err, MODELS.ollama) ?? claudeErrorMessage(err) ?? geminiErrorMessage(err) ?? grokErrorMessage(err)
  );
}

/** Preloads the local model in the background (no-op for cloud providers). */
export function warmup() {
  if (!ai.warmup) return;
  const t = Date.now();
  ai.warmup()
    .then(() => console.log(`  ✓ ${ai.model} loaded in ${((Date.now() - t) / 1000).toFixed(1)}s`))
    .catch(() => {});
}

/** Live check that the local engine is reachable and the model is downloaded. */
export async function engineHealth(): Promise<{ ok: boolean; message?: string }> {
  if (ai.id !== "ollama") return { ok: true };
  const host = process.env.OLLAMA_HOST ?? "http://127.0.0.1:11434";
  try {
    const res = await fetch(`${host}/api/tags`, { signal: AbortSignal.timeout(2500) });
    const { models = [] } = (await res.json()) as { models?: { name: string }[] };
    const want = MODELS.ollama.includes(":") ? MODELS.ollama : `${MODELS.ollama}:latest`;
    if (!models.some((m) => m.name === want)) {
      return { ok: false, message: `Ollama is running but the model isn't downloaded. Run: ollama pull ${MODELS.ollama}` };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "Ollama isn't running. Install it from ollama.com, start it, then refresh." };
  }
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
    `<resume>\n${p.resume ? p.resume.slice(0, 12_000) : "(no resume provided)"}\n</resume>`,
    `</candidate_profile>`,
  ].join("\n");
}

function jobBlock(j: Job) {
  return [
    `<job>`,
    `Title: ${j.title}`,
    `Company: ${j.company}`,
    j.location && `Location: ${j.location}`,
    j.salary && `Salary: ${j.salary}`,
    `Status: ${j.status}`,
    `<description>\n${j.description || "(no description pasted)"}\n</description>`,
    j.notes && `<notes>\n${j.notes}\n</notes>`,
    `</job>`,
  ]
    .filter(Boolean)
    .join("\n");
}

function roleBlock(r: Role) {
  return `<role>\nTitle: ${r.title}\n${r.team ? `Team: ${r.team}\n` : ""}${r.location ? `Location: ${r.location}\n` : ""}<description>\n${r.description || "(no description)"}\n</description>\n</role>`;
}

function candidateBlock(c: Candidate) {
  return `<candidate>\nName: ${c.name}\n<resume>\n${c.resume || "(no resume)"}\n</resume>\n</candidate>`;
}

function pipelineSummary(jobs: Job[]) {
  if (!jobs.length) return "(no jobs tracked yet)";
  const today = new Date();
  return jobs
    .map((j) => {
      const days = Math.round((+today - +new Date(j.updatedAt)) / 86_400_000);
      const score = j.analysis ? `, match ${j.analysis.matchScore}/100` : "";
      return `- [${j.id}] ${j.title} @ ${j.company}: status ${j.status}, last updated ${days}d ago${score}`;
    })
    .join("\n");
}

const COACH_SYSTEM = `You are a sharp, practical job-search strategist and career coach.
You give specific, honest advice grounded in the candidate's actual resume and the actual job text. You never invent experience the candidate doesn't have; when something is missing you say so and suggest how to close the gap or frame adjacent experience truthfully.
Prefer concrete actions, numbers and examples over generic encouragement. Keep formatting clean Markdown.`;

const RECRUITER_SYSTEM = `You are an experienced, fair technical recruiter and hiring manager.
You assess candidates only on job-relevant evidence in their resume and answers. Never consider or infer age, gender, ethnicity, religion, nationality, disability, marital status or other protected characteristics. When evidence is missing, say so rather than guessing.`;

const score = (what: string) => z.number().int().describe(`${what}, an integer from 0 to 100`);
const now = () => new Date().toISOString();

// ---------- candidate: job fit ----------

const AnalysisSchema = z.object({
  matchScore: score("Fit between the candidate and this role"),
  verdict: z.string().describe("One or two sentence bottom line: apply / stretch / skip and why"),
  strengths: z.array(z.string()).describe("Where the candidate clearly matches the requirements, citing resume evidence"),
  gaps: z.array(z.string()).describe("Requirements the candidate does not clearly meet"),
  missingKeywords: z.array(z.string()).describe("Important keywords/skills from the posting absent from the resume"),
  resumeBullets: z.array(z.string()).describe("3-5 rewritten resume bullets tailored to this job, truthful to the resume"),
  interviewQuestions: z.array(z.string()).describe("Likely interview questions for this role"),
  redFlags: z.array(z.string()).describe("Concerns about the posting itself. Empty if none"),
  nextSteps: z.array(z.string()).describe("Concrete next actions for this application"),
});

export async function analyzeJob(profile: Profile, job: Job): Promise<MatchAnalysis> {
  const out = await ai.structured({
    name: "job_fit_analysis",
    schema: AnalysisSchema,
    effort: "high",
    system: COACH_SYSTEM,
    prompt: `${profileBlock(profile)}\n\n${jobBlock(job)}\n\nAnalyze how well this candidate fits this job. Be calibrated: 85+ means a strong, interview-likely fit; below 50 means a long shot.`,
  });
  return { ...out, analyzedAt: now() };
}

// ---------- candidate: suggestions ----------

const SuggestionsSchema = z.object({
  summary: z.string().describe("2-3 sentence read on where the search stands"),
  nextActions: z
    .array(
      z.object({
        jobId: z.string().nullable().describe("The id in [brackets] of the related tracked job, or null"),
        title: z.string(),
        detail: z.string(),
        priority: z.enum(["high", "medium", "low"]),
      }),
    )
    .describe("The most valuable things to do this week, highest priority first"),
  roleIdeas: z.array(z.object({ title: z.string(), why: z.string() })).describe("Adjacent job titles worth considering"),
  searchQueries: z.array(z.string()).describe("Ready-to-paste job board search queries"),
  skillsToBuild: z
    .array(z.object({ skill: z.string(), why: z.string(), howToStart: z.string() }))
    .describe("Skills that would most increase the candidate's hit rate"),
});
export type Suggestions = z.infer<typeof SuggestionsSchema>;

export function suggest(profile: Profile, jobs: Job[], interviews: InterviewSession[]): Promise<Suggestions> {
  const mock = interviews
    .filter((i) => i.report)
    .slice(0, 5)
    .map((i) => `- ${i.setup.type} interview for ${i.setup.role}: ${i.report!.overallScore}/100. Improve: ${i.report!.improvements.slice(0, 2).join("; ")}`)
    .join("\n");
  return ai.structured({
    name: "job_search_suggestions",
    schema: SuggestionsSchema,
    effort: "medium",
    system: COACH_SYSTEM,
    prompt: `Today is ${new Date().toDateString()}.\n\n${profileBlock(profile)}\n\n<pipeline>\n${pipelineSummary(jobs)}\n</pipeline>\n\n<mock_interviews>\n${mock || "(none yet)"}\n</mock_interviews>\n\nReview this job search and give personalised suggestions. Flag stale applications that need a follow-up, saved jobs worth applying to, interview skills to practise, and gaps in the strategy.`,
  });
}

// ---------- candidate: resume review ----------

const ResumeReviewSchema = z.object({
  overallScore: score("Overall resume quality"),
  atsScore: score("How well an applicant tracking system would parse and rank it"),
  summary: z.string().describe("2-3 sentence overall assessment"),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  sectionFeedback: z
    .array(z.object({ section: z.string(), score: score("Section quality"), feedback: z.string() }))
    .describe("One entry per resume section present (Summary, Experience, Projects, Skills, Education…)"),
  rewrittenBullets: z
    .array(z.object({ original: z.string(), improved: z.string() }))
    .describe("3-6 weak bullets from the resume rewritten with action verbs and measurable impact, staying truthful"),
  missingSections: z.array(z.string()).describe("Sections recruiters expect that are missing. Empty if none"),
  keywordsToAdd: z.array(z.string()).describe("Relevant keywords for the target roles that are missing"),
});

export async function reviewResume(profile: Profile): Promise<ResumeReview> {
  if (!profile.resume.trim()) throw new AIError("Add your resume first (upload it or paste the text).", 400);
  const out = await ai.structured({
    name: "resume_review",
    schema: ResumeReviewSchema,
    effort: "high",
    system: `${COACH_SYSTEM}\nYou are reviewing a resume the way a senior recruiter and an ATS would.`,
    prompt: `${profileBlock(profile)}\n\nReview this resume for the candidate's target roles. Be specific and quote the resume where useful.`,
  });
  return { ...out, reviewedAt: now() };
}

// ---------- candidate: AI mock interview ----------

const TYPE_GUIDE: Record<InterviewSession["setup"]["type"], string> = {
  behavioral: "behavioural questions (past situations, teamwork, conflict, ownership); expect STAR-style answers",
  technical: "technical questions for the role (fundamentals, problem solving, system/design thinking at the right level); no live coding",
  mixed: "a mix of technical and behavioural questions",
  hr: "HR/screening questions (motivation, background, expectations, culture fit)",
};

/** Streams the interviewer's next message. `done` is true once the closing message has been sent. */
export async function interviewTurn(profile: Profile, session: InterviewSession, emit: Emit) {
  const { setup, transcript } = session;
  const asked = transcript.filter((t) => t.role === "interviewer").length;
  const isLast = asked >= setup.questions;

  const system = `You are a professional interviewer at ${setup.company || "a well-run tech company"} interviewing a ${setup.level}-level candidate for the role "${setup.role}".
Interview style: ${TYPE_GUIDE[setup.type]}.
Rules:
- Ask exactly ONE question per message. Never answer your own questions, and never give scores or feedback during the interview.
- Keep each message short and conversational (it may be read aloud): at most one brief, neutral acknowledgement of the previous answer, then the question.
- Tailor questions to the candidate's resume and the role. Vary topics; don't repeat questions.
- If an answer was vague, you may make the next question a focused follow-up.
This interview has ${setup.questions} questions in total.

${profileBlock(profile)}`;

  const messages: ChatMessage[] = transcript.map((t) => ({
    role: t.role === "interviewer" ? "assistant" : "user",
    content: t.content,
  }));
  const instruction = isLast
    ? "The candidate has answered the final question. Thank them briefly, say the interview is complete and that feedback is being prepared. Don't ask anything else."
    : asked === 0
      ? `Start the interview: greet the candidate in one sentence, then ask question 1 of ${setup.questions}.`
      : `Ask question ${asked + 1} of ${setup.questions}.`;
  const last = messages[messages.length - 1];
  if (!last || last.role === "assistant") messages.push({ role: "user", content: `[${instruction}]` });
  else messages[messages.length - 1] = { role: "user", content: `${last.content}\n\n[Interviewer note: ${instruction}]` };

  let text = "";
  await ai.stream({ system, messages, effort: "low" }, (e) => {
    if (e.type === "text") text += e.text;
    emit(e);
  });
  return { text: text.trim(), done: isLast };
}

const InterviewReportSchema = z.object({
  overallScore: score("Overall interview performance"),
  verdict: z.string().describe("2-3 sentence hiring-style verdict for this level"),
  dimensions: z
    .array(z.object({ name: z.string(), score: score("Dimension score"), comment: z.string() }))
    .describe("Exactly these five: Communication, Relevance, Depth, Structure, Confidence"),
  perQuestion: z
    .array(
      z.object({
        question: z.string(),
        score: score("Answer quality"),
        feedback: z.string().describe("What was good and what was missing"),
        strongerAnswer: z.string().describe("A concise model answer outline grounded in the candidate's real background"),
      }),
    )
    .describe("One entry per question that was asked and answered"),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()).describe("Specific things to practise before a real interview"),
});

export function evaluateInterview(profile: Profile, session: InterviewSession): Promise<InterviewReport> {
  const answered = session.transcript.filter((t) => t.role === "candidate").length;
  if (!answered) throw new AIError("Answer at least one question before asking for feedback.", 400);
  const transcript = session.transcript.map((t) => `${t.role === "interviewer" ? "INTERVIEWER" : "CANDIDATE"}: ${t.content}`).join("\n\n");
  return ai.structured({
    name: "interview_report",
    schema: InterviewReportSchema,
    effort: "high",
    system: `${COACH_SYSTEM}\nYou are now an interview coach grading a mock interview honestly. Be encouraging but calibrated: 80+ means it would likely pass a real ${session.setup.level}-level interview.`,
    prompt: `Role: ${session.setup.role} (${session.setup.level}, ${session.setup.type} interview${session.setup.company ? ` at ${session.setup.company}` : ""})\n\n${profileBlock(profile)}\n\n<transcript>\n${transcript}\n</transcript>\n\nGrade this mock interview. Only grade questions the candidate actually answered.`,
  });
}

// ---------- candidate: coding practice (LeetCode / HackerRank) ----------

const PracticeSchema = z.object({
  focusAreas: z
    .array(z.object({ topic: z.string(), why: z.string().describe("One sentence tying this topic to the candidate's resume or target roles") }))
    .describe("3-4 topics this candidate should drill next"),
  problems: z
    .array(
      z.object({
        title: z.string().describe("The exact official problem title as it appears on the platform"),
        platform: z.enum(["LeetCode", "HackerRank"]),
        difficulty: z.enum(["Easy", "Medium", "Hard"]),
        topic: z.string().describe("Main topic, e.g. Arrays & Hashing, Sliding Window, Graphs, Dynamic Programming, SQL"),
        why: z.string().describe("One sentence on why this problem helps this candidate specifically"),
      }),
    )
    .describe("Practice problems, ordered from warm-up to stretch"),
});

/** Search links are used instead of guessed problem URLs, so a slightly-off title still lands somewhere useful. */
function practiceUrl(platform: PracticeProblem["platform"], title: string) {
  const e = encodeURIComponent;
  return platform === "LeetCode"
    ? `https://leetcode.com/problemset/?search=${e(title)}`
    : `https://www.google.com/search?q=${e(`site:hackerrank.com/challenges ${title}`)}`;
}

export async function suggestPractice(
  profile: Profile,
  existing: PracticeProblem[],
  opts: { count: number; focus: string; platform: "both" | "LeetCode" | "HackerRank"; level: string },
) {
  const solved = existing.filter((p) => p.status === "solved");
  const avoid = existing.map((p) => `- ${p.title} (${p.platform}, ${p.status})`).join("\n");
  const platformRule =
    opts.platform === "both" ? "Mix LeetCode (algorithms, data structures) and HackerRank (language skills, SQL, problem-solving tracks) where each fits best." : `Only suggest ${opts.platform} problems.`;
  const out = await ai.structured({
    name: "coding_practice_plan",
    schema: PracticeSchema,
    effort: "medium",
    system: `${COACH_SYSTEM}\nYou are also a coding-interview coach who knows the LeetCode and HackerRank problem catalogues well. Only suggest real, well-known problems that exist on the platform, using their exact official titles. Never invent problems.`,
    prompt: `${profileBlock(profile)}

Candidate level: ${opts.level || "infer from the resume"}.
${opts.focus ? `The candidate wants to focus on: ${opts.focus}\n` : ""}Solved so far: ${solved.length} problems.

Already suggested (do NOT repeat any of these):
${avoid || "(none yet)"}

Suggest ${opts.count} NEW practice problems tailored to this resume and the target roles: cover the data structures, algorithms and skills these roles are interviewed on, lean on the candidate's languages and stack, and fill gaps the resume suggests. ${platformRule} Progress from warm-up to stretch, and step up the difficulty if they have already solved many.`,
  });
  return {
    focusAreas: out.focusAreas,
    problems: out.problems.slice(0, opts.count + 2).map((p) => ({ ...p, url: practiceUrl(p.platform, p.title) })),
  };
}

// ---------- candidate: cover letter & coach ----------

export async function coverLetter(profile: Profile, job: Job, tone: string, emit: Emit) {
  await ai.stream(
    {
      effort: "medium",
      system: `${COACH_SYSTEM}\nYou write cover letters that sound like a real, specific person: no clichés ("I am writing to express my interest"), no invented facts, under 350 words.`,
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

export async function chat(profile: Profile, jobs: Job[], history: ChatMessage[], emit: Emit) {
  await ai.stream(
    {
      effort: "medium",
      ...(ai.webSearch && { webSearch: 3 }),
      system: `${COACH_SYSTEM}\n${
        ai.webSearch
          ? "Use web search only when the question needs current facts (salaries, company news, market trends)."
          : "You have no internet access; when facts may be outdated (salaries, company news), say so."
      }\n\n${profileBlock(profile)}\n\n<pipeline>\n${pipelineSummary(jobs)}\n</pipeline>`,
      messages: history,
    },
    emit,
  );
}

// ---------- candidate: company research ----------

export async function researchCompany(profile: Profile, input: { company: string; role?: string; focus?: string }, emit: Emit) {
  const engine = web ?? ai;
  if (!web) emit({ type: "status", text: "Offline mode: using the local model's own knowledge, which may be outdated" });
  await engine.stream(
    {
      effort: "medium",
      ...(web && { webSearch: 6 }),
      system: `${COACH_SYSTEM}\nYou research companies for job seekers.${
        web
          ? " Use web search. Prefer recent (last 12 months) and primary sources."
          : " You have no internet access: use what you know, clearly mark anything that may be outdated, and never invent specific numbers or news."
      } Say clearly when information is uncertain.`,
      messages: [
        {
          role: "user",
          content: `${profileBlock(profile)}

Research **${input.company}**${input.role ? ` for a "${input.role}" application` : ""}.
${input.focus ? `Extra focus: ${input.focus}\n` : ""}
Write a concise briefing in Markdown with these sections:
## Snapshot (what they do, size, stage/funding or public, HQ)
## Recent news${web ? " (last 12 months, with dates)" : " (as of your knowledge)"}
## Culture & work style
## Interview process
## Compensation signals
## How this candidate should pitch themselves
## Smart questions to ask them`,
        },
      ],
    },
    emit,
  );
}

// ---------- candidate: job discovery ----------

const DiscoveredJob = z.object({
  title: z.string(),
  company: z.string(),
  location: z.string(),
  url: z.string().describe("Direct link to the posting"),
  salary: z.string().describe("Salary range if listed, else empty string"),
  summary: z.string().describe("1-2 sentence summary of the role"),
  whyFit: z.string().describe("Why it fits this candidate specifically"),
  fitScore: score("Rough fit estimate"),
});
const DiscoverResult = z.object({ jobs: z.array(DiscoveredJob) });
export type DiscoveredJob = z.infer<typeof DiscoveredJob>;

const SearchPlan = z.object({
  searches: z
    .array(
      z.object({
        title: z.string().describe("Job title to search"),
        keywords: z.string().describe("Extra keywords, may be empty"),
        location: z.string(),
        why: z.string(),
      }),
    )
    .describe("4-6 targeted searches"),
});

function boardLinks(q: string, loc: string) {
  const e = encodeURIComponent;
  return [
    { board: "LinkedIn", url: `https://www.linkedin.com/jobs/search/?keywords=${e(q)}&location=${e(loc)}` },
    { board: "Indeed", url: `https://www.indeed.com/jobs?q=${e(q)}&l=${e(loc)}` },
    { board: "Google Jobs", url: `https://www.google.com/search?q=${e(`${q} jobs ${loc}`)}&ibp=htl;jobs` },
  ];
}

export async function discoverJobs(profile: Profile, query: string, emit: Emit) {
  if (!web) {
    // No web access: plan targeted searches and hand back ready-made job board links.
    emit({ type: "status", text: "Planning targeted searches…" });
    const plan = await ai.structured({
      name: "search_plan",
      schema: SearchPlan,
      effort: "low",
      system: COACH_SYSTEM,
      prompt: `${profileBlock(profile)}\n\nRequest: ${query || "Find roles that fit my profile."}\n\nPlan the job board searches most likely to surface good-fit openings for this candidate.`,
    });
    emit({
      type: "result",
      data: {
        mode: "links",
        searches: plan.searches.map((s) => ({ ...s, links: boardLinks([s.title, s.keywords].filter(Boolean).join(" "), s.location) })),
      },
    });
    return;
  }

  const res = await web.stream(
    {
      effort: "medium",
      webSearch: 6,
      reportTool: {
        name: "report_jobs",
        description: "Submit the final list of job postings you found. Call this exactly once, at the end.",
        schema: DiscoverResult,
      },
      system: `${COACH_SYSTEM}\nYou find currently open job postings using web search. Only include postings you actually found, with their real URLs. Prefer company career pages and major job boards; skip postings that look expired.`,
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
    emit({ type: "result", data: { mode: "jobs", jobs: [] } });
    return;
  }
  const parsed = DiscoverResult.safeParse(res.toolInput);
  if (!parsed.success) throw new AIError("The job list came back malformed. Try again.");
  emit({ type: "result", data: { mode: "jobs", ...parsed.data } });
}

// ---------- interviewer: screening, kit, live scoring, decision ----------

const ScreeningSchema = z.object({
  score: score("Overall fit for the role"),
  recommendation: z.enum(["strong yes", "yes", "maybe", "no"]).describe("Whether to advance to interview"),
  summary: z.string().describe("2-3 sentence candidate summary for the hiring team"),
  strengths: z.array(z.string()),
  concerns: z.array(z.string()),
  mustHaves: z
    .array(
      z.object({
        requirement: z.string(),
        met: z.enum(["yes", "partial", "no"]),
        evidence: z.string().describe("Resume evidence, or 'not mentioned'"),
      }),
    )
    .describe("The role's key requirements and whether the resume shows each"),
});

export async function screenCandidate(role: Role, cand: Candidate): Promise<Screening> {
  if (!cand.resume.trim()) throw new AIError("This candidate has no resume text to screen.", 400);
  const out = await ai.structured({
    name: "candidate_screening",
    schema: ScreeningSchema,
    effort: "high",
    system: RECRUITER_SYSTEM,
    prompt: `${roleBlock(role)}\n\n${candidateBlock(cand)}\n\nScreen this candidate against the role. Be calibrated: 85+ = clearly strong, 60-84 = worth a conversation, below 60 = weak fit.`,
  });
  return { ...out, screenedAt: now() };
}

const KitSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string(),
        why: z.string().describe("What this probes and why it matters for this candidate"),
        lookFor: z.string().describe("What a strong answer includes"),
        redFlags: z.string().describe("Warning signs in an answer"),
      }),
    )
    .describe("6-8 interview questions tailored to the role and this candidate's resume, probing their gaps"),
});

export function interviewKit(role: Role, cand: Candidate): Promise<InterviewKit> {
  return ai.structured({
    name: "interview_kit",
    schema: KitSchema,
    effort: "high",
    system: RECRUITER_SYSTEM,
    prompt: `${roleBlock(role)}\n\n${candidateBlock(cand)}${
      cand.screening ? `\n\n<screening_concerns>\n${cand.screening.concerns.join("\n")}\n</screening_concerns>` : ""
    }\n\nWrite a structured interview kit for this candidate.`,
  });
}

const ScoreSchema = z.object({
  score: score("Answer quality against what the role needs"),
  assessment: z.string().describe("2-3 sentences: what the answer showed and what was missing"),
  followUp: z.string().describe("The single best follow-up question to ask next"),
});

export async function scoreAnswer(role: Role, cand: Candidate, question: string, notes: string): Promise<ScoredAnswer> {
  if (!question.trim() || !notes.trim()) throw new AIError("Enter the question and your notes on the answer.", 400);
  const out = await ai.structured({
    name: "answer_score",
    schema: ScoreSchema,
    effort: "medium",
    system: RECRUITER_SYSTEM,
    prompt: `${roleBlock(role)}\n\n${candidateBlock(cand)}\n\nQuestion asked: ${question}\n\nInterviewer's notes on the candidate's answer:\n${notes}\n\nScore this answer.`,
  });
  return { question, notes, ...out };
}

const DecisionSchema = z.object({
  recommendation: z.enum(["strong hire", "hire", "lean no", "no hire"]),
  rationale: z.string().describe("3-4 sentences grounded in the screening and interview evidence"),
  risks: z.array(z.string()),
  nextSteps: z.array(z.string()),
});
export type Decision = z.infer<typeof DecisionSchema>;

export function hiringDecision(role: Role, cand: Candidate): Promise<Decision> {
  if (!cand.answers.length && !cand.screening) throw new AIError("Screen the candidate or score some answers first.", 400);
  const answers = cand.answers.map((a, i) => `Q${i + 1}: ${a.question}\nNotes: ${a.notes}\nScore: ${a.score}/100. ${a.assessment}`).join("\n\n");
  return ai.structured({
    name: "hiring_decision",
    schema: DecisionSchema,
    effort: "high",
    system: RECRUITER_SYSTEM,
    prompt: `${roleBlock(role)}\n\n${candidateBlock(cand)}\n\n<screening>\n${
      cand.screening ? `${cand.screening.score}/100, ${cand.screening.recommendation}. ${cand.screening.summary}` : "(not screened)"
    }\n</screening>\n\n<interview>\n${answers || "(no scored answers)"}\n</interview>\n\nWrite the hiring recommendation.`,
  });
}
