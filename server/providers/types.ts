import { z } from "zod";

export type StreamEvent =
  | { type: "text"; text: string }
  | { type: "status"; text: string }
  | { type: "source"; title: string; url: string }
  | { type: "result"; data: unknown }
  | { type: "error"; message: string }
  | { type: "done" };
export type Emit = (e: StreamEvent) => void;

export type Effort = "low" | "medium" | "high";
export type ChatMessage = { role: "user" | "assistant"; content: string };

export interface StructuredRequest<T> {
  system: string;
  prompt: string;
  name: string;
  schema: z.ZodType<T>;
  effort: Effort;
}

export interface StreamRequest {
  system: string;
  messages: ChatMessage[];
  effort: Effort;
  /** Max web searches; omit for no web access. */
  webSearch?: number;
  /** A function tool the model calls once at the end to return structured results. */
  reportTool?: { name: string; description: string; schema: z.ZodType };
}

export interface StreamResult {
  /** Raw input of the report tool call, if the model made one (validate before use). */
  toolInput?: unknown;
  truncated: boolean;
}

export interface Provider {
  id: "ollama" | "claude" | "grok" | "gemini";
  model: string;
  /** Whether the provider can search the web (local models can't). */
  webSearch: boolean;
  structured<T>(req: StructuredRequest<T>): Promise<T>;
  /** Optional: preload the model so the first request isn't slow. */
  warmup?(): Promise<void>;
  stream(req: StreamRequest, emit: Emit): Promise<StreamResult>;
}

/** Errors whose message is safe and useful to show the user. */
export class AIError extends Error {
  constructor(message: string, public status = 422) {
    super(message);
  }
}

/** Zod → JSON Schema suitable for strict structured outputs / strict tools. */
export function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  const out = z.toJSONSchema(schema) as Record<string, unknown>;
  delete out.$schema;
  return stripIntBounds(out) as Record<string, unknown>;
}

// z.number().int() emits ±MAX_SAFE_INTEGER bounds, which strict modes reject.
function stripIntBounds(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(stripIntBounds);
  if (node && typeof node === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      if ((k === "minimum" || k === "maximum") && Math.abs(v as number) >= Number.MAX_SAFE_INTEGER) continue;
      o[k] = stripIntBounds(v);
    }
    return o;
  }
  return node;
}
