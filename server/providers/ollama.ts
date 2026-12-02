import { Ollama } from "ollama";
import { AIError, jsonSchema, type Emit, type Provider, type StreamRequest } from "./types.js";

/**
 * Local AI through Ollama (https://ollama.com): runs on your own machine, so
 * there are no API keys, no costs and no rate limits. No web access.
 */
/** Logs how long a local AI call took and where the time went (model loading vs reading vs writing). */
function logTiming(label: string, r: { total_duration?: number; load_duration?: number; prompt_eval_count?: number; prompt_eval_duration?: number; eval_count?: number; eval_duration?: number }) {
  const s = (ns?: number) => ((ns ?? 0) / 1e9).toFixed(1);
  const tps = r.eval_count && r.eval_duration ? (r.eval_count / (r.eval_duration / 1e9)).toFixed(1) : "?";
  console.log(
    `[ai] ${label}: ${s(r.total_duration)}s total | load ${s(r.load_duration)}s | read ${r.prompt_eval_count ?? "?"} tokens in ${s(r.prompt_eval_duration)}s | wrote ${r.eval_count ?? "?"} tokens in ${s(r.eval_duration)}s (${tps} tokens/s)`,
  );
}

export function createOllama(model: string): Provider {
  const host = process.env.OLLAMA_HOST ?? "http://127.0.0.1:11434";
  const ollama = new Ollama({ host });
  // Context window: Ollama's default (2-4k) silently truncates a resume + job
  // description, but a huge window makes every request slower on a CPU.
  // Use 8k (fits nearly every prompt) and only go to 16k for very long input.
  // Changing num_ctx forces Ollama to reload the model, so keep it stable.
  const fixedCtx = process.env.OLLAMA_NUM_CTX ? Number(process.env.OLLAMA_NUM_CTX) : 0;
  const ctxFor = (...texts: string[]) => {
    if (fixedCtx) return fixedCtx;
    const approxTokens = texts.reduce((n, t) => n + t.length, 0) / 3.2 + 3500; // prompt + room for the answer
    return approxTokens > 8192 ? 16384 : 8192;
  };
  // Keep the model loaded between requests (Ollama's default unloads after 5 idle minutes).
  const keep_alive = process.env.OLLAMA_KEEP_ALIVE ?? "30m";

  return {
    id: "ollama",
    model,
    webSearch: false,

    /** Loads the model into memory ahead of the first real request. */
    async warmup() {
      await ollama.generate({ model, prompt: "", keep_alive, options: { num_ctx: fixedCtx || 8192 } });
    },

    async structured(req) {
      const res = await ollama.chat({
        model,
        keep_alive,
        options: { num_ctx: ctxFor(req.system, req.prompt), num_predict: 3072, temperature: 0.3 },
        format: jsonSchema(req.schema),
        messages: [
          { role: "system", content: `${req.system}\n\nRespond with JSON only.` },
          { role: "user", content: req.prompt },
        ],
      });
      logTiming(req.name, res);
      if (res.done_reason === "length") throw new AIError("The local model's answer was too long and got cut off. Please try again.");
      let raw: unknown;
      try {
        raw = JSON.parse(res.message.content);
      } catch {
        throw new AIError("The local model returned malformed JSON. Try again, or use a larger model.");
      }
      const parsed = req.schema.safeParse(raw);
      if (!parsed.success) throw new AIError("The local model's answer didn't match the expected format. Try again, or use a larger model.");
      return parsed.data;
    },

    async stream(req: StreamRequest, emit: Emit) {
      // Local models can't search the web; tool-based flows are routed elsewhere.
      if (req.reportTool) throw new AIError("This feature needs web search, which local models don't have. Add a cloud API key to use it.", 400);
      const stream = await ollama.chat({
        model,
        stream: true,
        keep_alive,
        options: { num_ctx: ctxFor(req.system, ...req.messages.map((m) => m.content)), num_predict: 2048 },
        messages: [
          { role: "system", content: req.system },
          ...req.messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      });
      let truncated = false;
      for await (const part of stream) {
        if (part.message?.content) emit({ type: "text", text: part.message.content });
        if (part.done) logTiming("stream", part);
        if (part.done && part.done_reason === "length") truncated = true;
      }
      return { toolInput: undefined, truncated };
    },
  };
}

export function ollamaErrorMessage(err: unknown, model: string): { status: number; message: string } | undefined {
  const e = err as { name?: string; status_code?: number; message?: string; cause?: { code?: string } };
  const msg = e?.message ?? "";
  if (e?.cause?.code === "ECONNREFUSED" || /fetch failed|ECONNREFUSED/i.test(msg)) {
    return { status: 503, message: "Can't reach Ollama. Install it from ollama.com and make sure it's running, then try again." };
  }
  if (e?.name === "ResponseError") {
    if (e.status_code === 404 || /not found/i.test(msg)) {
      return { status: 404, message: `The model "${model}" isn't downloaded yet. Run: ollama pull ${model}` };
    }
    return { status: 502, message: `Ollama error: ${msg}` };
  }
  return undefined;
}
