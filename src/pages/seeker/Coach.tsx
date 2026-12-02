import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Source } from "../../api";
import { userKey } from "../../state";
import { Button, ErrorBox, Markdown, PageHeader, Sources, Spinner, Textarea, cx, useStream } from "../../components/ui";

interface Msg {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

const KEY = () => userKey("shadowme.chat");
const STARTERS = [
  "Roast my resume. What would make a recruiter skip it?",
  "Which of my tracked jobs should I prioritise this week?",
  "How do I answer 'tell me about yourself' with my background?",
  "Give me a 30-day plan to land interviews.",
];

export function Coach() {
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY()) ?? "[]");
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState("");
  const s = useStream();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(KEY(), JSON.stringify(msgs.slice(-40)));
    } catch {}
  }, [msgs]);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, s.text]);

  function send(text: string) {
    if (!text.trim() || s.running) return;
    const next: Msg[] = [...msgs, { role: "user", content: text.trim() }];
    setMsgs(next);
    setInput("");
    s.run("/api/ai/chat", { messages: next.map(({ role, content }) => ({ role, content })) }, (full, sources) => full && setMsgs((m) => [...m, { role: "assistant", content: full, sources }]));
  }

  return (
    <div className="flex h-[calc(100dvh-7rem)] flex-col lg:h-[calc(100dvh-5rem)]">
      <PageHeader title="AI coach" subtitle="Knows your resume, applications and interview results." actions={msgs.length > 0 && <Button variant="secondary" onClick={() => setMsgs([])}>New chat</Button>} />
      <div className="flex-1 space-y-4 overflow-y-auto pb-4">
        {msgs.length === 0 && !s.running && (
          <div className="grid gap-3 sm:grid-cols-2">
            {STARTERS.map((q) => (
              <button key={q} onClick={() => send(q)} className="rounded-2xl bg-white p-4 text-left text-sm shadow-sm ring-1 ring-zinc-200 transition hover:ring-brand-400 dark:bg-ink dark:ring-zinc-800">
                {q}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <Bubble key={i} m={m} />
        ))}
        {s.running && (
          <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-4 py-3 shadow-sm ring-1 ring-zinc-200 dark:bg-ink dark:ring-zinc-800">
            {s.text ? <Markdown text={s.text} /> : <Spinner label={s.status || "Thinking…"} className="text-zinc-500" />}
          </div>
        )}
        <ErrorBox message={s.error} />
        <div ref={end} />
      </div>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          send(input);
        }}
        className="flex items-end gap-2 rounded-2xl bg-white p-2 shadow-sm ring-1 ring-zinc-200 dark:bg-ink dark:ring-zinc-800"
      >
        <Textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          placeholder="Ask anything about your job search…"
          className="shadow-none ring-0 focus:ring-0"
        />
        <Button type="submit" disabled={s.running || !input.trim()}>Send</Button>
      </form>
    </div>
  );
}

function Bubble({ m }: { m: Msg }) {
  const me = m.role === "user";
  return (
    <div className={cx("max-w-[85%] rounded-2xl px-4 py-3 text-sm", me ? "ml-auto rounded-tr-sm bg-brand-500 whitespace-pre-wrap text-white" : "rounded-tl-sm bg-white shadow-sm ring-1 ring-zinc-200 dark:bg-ink dark:ring-zinc-800")}>
      {me ? m.content : <Markdown text={m.content} />}
      {m.sources && <Sources sources={m.sources} />}
    </div>
  );
}
