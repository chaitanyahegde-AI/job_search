import OpenAI from "openai";
import { AIError, jsonSchema, type Emit, type Effort, type Provider, type StreamRequest } from "./types.js";

/**
 * xAI Grok via its Responses API (OpenAI-compatible) at https://api.x.ai/v1.
 * Uses the server-side `web_search` tool, JSON-schema structured output and
 * strict function tools.
 */
export function createGrok(model: string): Provider {
  const client = new OpenAI({
    apiKey: process.env.XAI_API_KEY,
    baseURL: process.env.XAI_BASE_URL ?? "https://api.x.ai/v1",
  });

  // Only send reasoning effort when the user opts in: not every Grok model accepts it.
  const reasoning = (effort: Effort) =>
    process.env.GROK_REASONING === "1" ? { reasoning: { effort } } : {};

  type Input = OpenAI.Responses.ResponseInput;
  const toInput = (system: string, messages: { role: "user" | "assistant"; content: string }[]): Input => [
    { role: "system", content: system },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  return {
    id: "grok",
    model,
    webSearch: true,

    async structured(req) {
      const res = await client.responses.create({
        model,
        input: toInput(req.system, [{ role: "user", content: req.prompt }]),
        max_output_tokens: 16000,
        text: { format: { type: "json_schema", name: req.name, strict: true, schema: jsonSchema(req.schema) } },
        ...reasoning(req.effort),
      });
      if (res.status === "incomplete") throw new AIError("Grok's response was cut off. Try again.");
      let raw: unknown;
      try {
        raw = JSON.parse(res.output_text);
      } catch {
        throw new AIError("Grok returned a response that couldn't be parsed. Try again.");
      }
      const parsed = req.schema.safeParse(raw);
      if (!parsed.success) throw new AIError("Grok's response didn't match the expected format. Try again.");
      return parsed.data;
    },

    async stream(req: StreamRequest, emit: Emit) {
      const tools: OpenAI.Responses.Tool[] = [];
      if (req.webSearch) tools.push({ type: "web_search" } as OpenAI.Responses.Tool);
      if (req.reportTool) {
        tools.push({
          type: "function",
          name: req.reportTool.name,
          description: req.reportTool.description,
          strict: true,
          parameters: jsonSchema(req.reportTool.schema),
        });
      }

      const stream = await client.responses.create({
        model,
        input: toInput(req.system, req.messages),
        max_output_tokens: 32000,
        stream: true,
        ...(tools.length && { tools, tool_choice: "auto" as const }),
        ...(req.webSearch && { include: ["web_search_call.action.sources"] as OpenAI.Responses.ResponseIncludable[] }),
        ...reasoning(req.effort),
      });

      let toolInput: unknown;
      let truncated = false;
      for await (const ev of stream) {
        switch (ev.type) {
          case "response.output_text.delta":
            emit({ type: "text", text: ev.delta });
            break;
          case "response.output_text.annotation.added": {
            const a = ev.annotation as { type?: string; url?: string; title?: string } | null;
            if (a?.type === "url_citation" && a.url) emit({ type: "source", title: a.title || a.url, url: a.url });
            break;
          }
          case "response.output_item.added":
            if (ev.item.type === "web_search_call") emit({ type: "status", text: "Searching the web…" });
            break;
          case "response.output_item.done": {
            const item = ev.item as { type: string; name?: string; arguments?: string; action?: { sources?: { url?: string }[] } };
            if (item.type === "web_search_call") {
              for (const s of item.action?.sources ?? []) if (s.url) emit({ type: "source", title: s.url, url: s.url });
            }
            if (item.type === "function_call" && item.name === req.reportTool?.name) {
              try {
                toolInput = JSON.parse(item.arguments ?? "");
              } catch {
                throw new AIError("Grok's results came back malformed. Try again.");
              }
            }
            break;
          }
          case "response.incomplete":
            truncated = true;
            break;
          case "response.failed":
            throw new AIError(`Grok request failed: ${ev.response.error?.message ?? "unknown error"}`, 502);
          case "error":
            throw new AIError(`Grok error: ${ev.message}`, 502);
        }
      }
      return { toolInput, truncated };
    },
  };
}

export function grokErrorMessage(err: unknown): { status: number; message: string } | undefined {
  if (err instanceof OpenAI.AuthenticationError) return { status: 401, message: "xAI API key is invalid or missing. Check XAI_API_KEY in .env." };
  if (err instanceof OpenAI.PermissionDeniedError) return { status: 403, message: `xAI refused access (out of credits?): ${err.message}` };
  if (err instanceof OpenAI.RateLimitError) return { status: 429, message: "Rate limited by xAI. Wait a moment and retry." };
  if (err instanceof OpenAI.NotFoundError) return { status: 404, message: `xAI couldn't find that model. Check GROK_MODEL in .env. (${err.message})` };
  if (err instanceof OpenAI.BadRequestError) return { status: 400, message: `xAI rejected the request: ${err.message}` };
  if (err instanceof OpenAI.APIError) return { status: 502, message: `xAI API error (${err.status ?? "network"}): ${err.message}` };
  return undefined;
}
