/**
 * AI assistant contract. Every change the model wants is a tool call the app turns into a
 * proposed diff; nothing is written until the user accepts it (M9).
 */
export interface AiMessage {
  role: "user" | "assistant";
  text: string;
}

export interface AiTool {
  name: string;
  description: string;
  /** JSON Schema for the tool input */
  inputSchema: Record<string, unknown>;
}

export interface AiToolCall {
  tool: string;
  input: Record<string, unknown>;
}

export interface AiResponse {
  text: string;
  toolCalls: AiToolCall[];
  usage: { inputTokens: number; outputTokens: number };
  model: string;
}

export interface AiProvider {
  readonly id: string;
  chat(req: { system: string; messages: AiMessage[]; tools: AiTool[] }): Promise<AiResponse>;
}

export { mockAi } from "./mock";
