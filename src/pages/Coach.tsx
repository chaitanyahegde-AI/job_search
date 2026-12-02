import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AppCtx } from "../App";
import { ErrorBox, Markdown, Sources, Spinner, useStream } from "../ui";
import type { Source } from "../api";

interface Msg {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

const KEY = "jobscout.chat";
const STARTERS = [
  "Roast my resume. What would make a recruiter skip it?",
  "Which of my tracked jobs should I prioritise this week?",
  "What salary should I ask for as a new-grad ML engineer in Bangalore?",
  "Give me a 30-day plan to land interviews.",
];

export function Coach({ ctx: _ctx }: { ctx: AppCtx }) {
  const [msgs, setMsgs] = useState<Msg[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? "[]");
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState("");
  const s = useStream();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(msgs.slice(-40)));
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
    s.run(
      "/api/ai/chat",
      { messages: next.map(({ role, content }) => ({ role, content })) },
      (full, sources) => full && setMsgs((m) => [...m, { role: "assistant", content: full, sources }]),
    );
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    send(input);
  }

  return (
    <div className="page chat-page">
      <header className="page-head">
        <div>
          <h1>AI Coach</h1>
          <p className="muted">Knows your resume and pipeline. Can search the web for salaries and market info.</p>
        </div>
        {msgs.length > 0 && (
          <button className="btn ghost" onClick={() => setMsgs([])}>
            New chat
          </button>
        )}
      </header>

      <div className="chat">
        {msgs.length === 0 && !s.running && (
          <div className="starters">
            {STARTERS.map((q) => (
              <button key={q} className="starter" onClick={() => send(q)}>
                {q}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`bubble ${m.role}`}>
            {m.role === "assistant" ? <Markdown text={m.content} /> : m.content}
            {m.sources && <Sources sources={m.sources} />}
          </div>
        ))}
        {s.running && (
          <div className="bubble assistant">
            {s.text ? <Markdown text={s.text} /> : <Spinner label={s.status || "Thinking…"} />}
            <Sources sources={s.sources} />
          </div>
        )}
        <ErrorBox message={s.error} />
        <div ref={end} />
      </div>

      <form className="composer" onSubmit={submit}>
        <textarea
          className="input"
          rows={2}
          value={input}
          placeholder="Ask anything about your search…"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
        />
        <button className="btn primary" disabled={s.running || !input.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
