import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AIError, jsonSchema, type Emit, type Provider, type StreamRequest } from "./types.js";

type BetaMessage = Anthropic.Beta.BetaMessage;

export function createClaude(model: string): Provider {
  const client = new Anthropic();

  // Server-side refusal fallback: if the model declines, the API re-runs the
  // request on a fallback model it picks by refusal category.
  const common = {
    model,
    betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[],
    fallbacks: "default" as const,
  };

  function assertNotRefused(msg: BetaMessage) {
    if (msg.stop_reason === "refusal") throw new AIError("Claude declined this request. Try rephrasing it.");
  }

  return {
    id: "claude",
    model,
    webSearch: true,

    async structured(req) {
      const res = await client.beta.messages.parse({
        ...common,
        max_tokens: 16000,
        output_config: { effort: req.effort, format: betaZodOutputFormat(req.schema) },
        system: req.system,
        messages: [{ role: "user", content: req.prompt }],
      });
      assertNotRefused(res);
      if (!res.parsed_output) throw new AIError("Claude returned a response that couldn't be parsed. Try again.");
      return res.parsed_output as never;
    },

    async stream(req: StreamRequest, emit: Emit) {
      const tools: Anthropic.Beta.BetaToolUnion[] = [];
      if (req.webSearch) tools.push({ type: "web_search_20260209", name: "web_search", max_uses: req.webSearch });
      if (req.reportTool) {
        tools.push({
          name: req.reportTool.name,
          description: req.reportTool.description,
          strict: true,
          eager_input_streaming: true,
          input_schema: jsonSchema(req.reportTool.schema) as Anthropic.Beta.BetaTool.InputSchema,
        });
      }

      let messages: Anthropic.Beta.BetaMessageParam[] = req.messages.map((m) => ({ role: m.role, content: m.content }));
      // Re-issue on pause_turn (long server-tool turns).
      for (let i = 0; i < 5; i++) {
        const stream = client.beta.messages.stream({
          ...common,
          max_tokens: 64000,
          output_config: { effort: req.effort },
          cache_control: { type: "ephemeral" },
          system: req.system,
          ...(tools.length && { tools, tool_choice: { type: "auto" as const } }),
          messages,
        });
        for await (const ev of stream) {
          if (ev.type === "content_block_start") {
            const b = ev.content_block;
            if (b.type === "server_tool_use" && b.name === "web_search") emit({ type: "status", text: "Searching the web…" });
            if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
              for (const r of b.content) emit({ type: "source", title: r.title, url: r.url });
            }
          } else if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            emit({ type: "text", text: ev.delta.text });
          }
        }
        const msg = await stream.finalMessage();
        assertNotRefused(msg);
        if (msg.stop_reason === "pause_turn") {
          messages = [...messages, { role: "assistant", content: msg.content }];
          continue;
        }
        const call = msg.content.find((b) => b.type === "tool_use" && b.name === req.reportTool?.name);
        return {
          toolInput: call?.type === "tool_use" ? call.input : undefined,
          truncated: msg.stop_reason === "max_tokens",
        };
      }
      throw new AIError("The request took too many steps. Try a narrower question.");
    },
  };
}

export function claudeErrorMessage(err: unknown): { status: number; message: string } | undefined {
  if (err instanceof Anthropic.AuthenticationError) return { status: 401, message: "Anthropic API key is invalid or missing." };
  if (err instanceof Anthropic.PermissionDeniedError) return { status: 403, message: `Anthropic API refused access: ${err.message}` };
  if (err instanceof Anthropic.RateLimitError) return { status: 429, message: "Rate limited by the Anthropic API. Wait a moment and retry." };
  if (err instanceof Anthropic.BadRequestError) return { status: 400, message: `Request rejected: ${err.message}` };
  if (err instanceof Anthropic.APIError) return { status: 502, message: `Anthropic API error (${err.status ?? "network"}): ${err.message}` };
  return undefined;
}
