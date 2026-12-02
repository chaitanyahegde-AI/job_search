import { Ollama } from "ollama";
import { AIError, jsonSchema, type Emit, type Provider, type StreamRequest } from "./types.js";

/**
 * Local AI through Ollama (https://ollama.com): runs on your own machine, so
 * there are no API keys, no costs and no rate limits. No web access.
 */
export function createOllama(model: string): Provider {
  const host = process.env.OLLAMA_HOST ?? "http://127.0.0.1:11434";
  const ollama = new Ollama({ host });
  // Ollama's default context window is small and silently truncates long
  // prompts (resume + job description), so ask for a bigger one.
  const options = { num_ctx: Number(process.env.OLLAMA_NUM_CTX ?? 16384) };

  return {
    id: "ollama",
    model,
    webSearch: false,

    async structured(req) {
      const res = await ollama.chat({
        model,
        options: { ...options, temperature: 0.3 },
        format: jsonSchema(req.schema),
        messages: [
          { role: "system", content: `${req.system}\n\nRespond with JSON only.` },
          { role: "user", content: req.prompt },
        ],
      });
      if (res.done_reason === "length") throw new AIError("The local model's answer was cut off. Try again, or raise OLLAMA_NUM_CTX.");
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
        options,
        messages: [
          { role: "system", content: req.system },
          ...req.messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      });
      let truncated = false;
      for await (const part of stream) {
        if (part.message?.content) emit({ type: "text", text: part.message.content });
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
