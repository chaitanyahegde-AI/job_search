import { ApiError, GoogleGenAI, type Content, type GenerateContentResponse } from "@google/genai";
import { AIError, jsonSchema, type ChatMessage, type Emit, type Provider, type StreamRequest } from "./types.js";

/**
 * Google Gemini via the Gemini Developer API (API key from Google AI Studio).
 * Uses Google Search grounding for web access and responseJsonSchema for
 * structured output.
 */
export function createGemini(model: string): Provider {
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    ...(process.env.GEMINI_BASE_URL && { httpOptions: { baseUrl: process.env.GEMINI_BASE_URL } }),
  });

  const toContents = (messages: ChatMessage[]): Content[] =>
    messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));

  function checkFinish(res: GenerateContentResponse) {
    const c = res.candidates?.[0];
    if (res.promptFeedback?.blockReason) throw new AIError(`Gemini blocked this request (${res.promptFeedback.blockReason}). Try rephrasing it.`);
    if (c?.finishReason === "SAFETY" || c?.finishReason === "PROHIBITED_CONTENT") throw new AIError("Gemini declined this request. Try rephrasing it.");
    return c?.finishReason === "MAX_TOKENS";
  }

  const provider: Provider = {
    id: "gemini",
    model,
    webSearch: true,

    async structured(req) {
      const res = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: req.prompt }] }],
        config: {
          systemInstruction: req.system,
          maxOutputTokens: 16000,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema(req.schema),
        },
      });
      if (checkFinish(res)) throw new AIError("Gemini's response was cut off. Try again.");
      let raw: unknown;
      try {
        raw = JSON.parse(res.text ?? "");
      } catch {
        throw new AIError("Gemini returned a response that couldn't be parsed. Try again.");
      }
      const parsed = req.schema.safeParse(raw);
      if (!parsed.success) throw new AIError("Gemini's response didn't match the expected format. Try again.");
      return parsed.data;
    },

    async stream(req: StreamRequest, emit: Emit) {
      // Structured results + web search: search first (grounded, streamed as
      // status only), then extract the structured result from those findings.
      // This works on every Gemini model, whether or not it can combine
      // Google Search with function calling.
      if (req.reportTool) {
        let findings = "";
        const res = await runStream(req, (e) => (e.type === "text" ? (findings += e.text) : emit(e)));
        if (!findings.trim()) return { toolInput: undefined, truncated: res.truncated };
        emit({ type: "status", text: "Organising results…" });
        const toolInput = await provider.structured({
          name: req.reportTool.name,
          schema: req.reportTool.schema,
          effort: "low",
          system: "You convert research notes into structured data. Use only facts present in the notes; never invent postings or URLs.",
          prompt: `${req.reportTool.description}\n\nBuild the result from these research notes:\n\n<notes>\n${findings}\n</notes>`,
        });
        return { toolInput, truncated: false };
      }
      return runStream(req, emit);
    },
  };

  async function runStream(req: StreamRequest, emit: Emit) {
    const system = req.reportTool
      ? `${req.system}\n\nYou have no report tool in this step: instead of calling one, list every matching posting you find with its title, company, location, salary (if listed), the direct URL, a one-line summary and why it fits the candidate.`
      : req.system;
    const stream = await ai.models.generateContentStream({
      model,
      contents: toContents(req.messages),
      config: {
        systemInstruction: system,
        maxOutputTokens: 32000,
        ...(req.webSearch && { tools: [{ googleSearch: {} }] }),
      },
    });

    const seenQueries = new Set<string>();
    const seenSources = new Set<string>();
    let truncated = false;
    for await (const chunk of stream) {
      truncated = checkFinish(chunk) || truncated;
      const meta = chunk.candidates?.[0]?.groundingMetadata;
      for (const q of meta?.webSearchQueries ?? []) {
        if (!seenQueries.has(q)) {
          seenQueries.add(q);
          emit({ type: "status", text: `Searching: ${q}` });
        }
      }
      for (const g of meta?.groundingChunks ?? []) {
        const uri = g.web?.uri;
        if (uri && !seenSources.has(uri)) {
          seenSources.add(uri);
          emit({ type: "source", title: g.web?.title || uri, url: uri });
        }
      }
      const text = chunk.text;
      if (text) emit({ type: "text", text });
    }
    return { toolInput: undefined, truncated };
  }

  return provider;
}

export function geminiErrorMessage(err: unknown): { status: number; message: string } | undefined {
  if (!(err instanceof ApiError)) return undefined;
  const s = err.status;
  const reason = googleReason(err.message);
  if (s === 400 && /api key/i.test(reason)) return { status: 401, message: "Gemini API key is invalid. Check GEMINI_API_KEY in .env." };
  if (s === 401) return { status: 401, message: `Gemini rejected the API key. Check GEMINI_API_KEY in .env. (${reason})` };
  if (s === 403) return { status: 403, message: `Google refused the request: ${reason}` };
  if (s === 404) return { status: 404, message: `Gemini couldn't find that model. Check GEMINI_MODEL in .env. (${reason})` };
  if (s === 429) return { status: 429, message: `Gemini rate limit or quota reached. Wait a minute and retry. (${reason})` };
  if (s === 400) return { status: 400, message: `Gemini rejected the request: ${reason}` };
  return { status: 502, message: `Gemini API error (${s}): ${reason}` };
}

/** Pulls Google's human-readable message out of the (sometimes doubly) JSON-encoded error body. */
function googleReason(raw: string): string {
  let msg = raw;
  for (let i = 0; i < 3; i++) {
    try {
      const inner = JSON.parse(msg)?.error?.message;
      if (typeof inner !== "string") break;
      msg = inner;
    } catch {
      break;
    }
  }
  return msg.trim();
}
