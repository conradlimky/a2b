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

/** Canned, schema-shaped answers so the diff-and-approve UI works with no key. */
export const mockAi: AiProvider = {
  id: "mock",
  async chat({ messages, tools }) {
    const last = messages[messages.length - 1]?.text ?? "";
    const canAdd = tools.some((t) => t.name === "add_place_to_day");
    const wantsAdd = /add|fill|suggest|plan/i.test(last);
    return {
      text: wantsAdd && canAdd ? "Here is one idea to slot in. Review it before it is added." : "I can help plan days, fill gaps or answer questions about this trip.",
      toolCalls: wantsAdd && canAdd ? [{ tool: "add_place_to_day", input: { query: "Gwangjang Market", dayIndex: 0, startTime: "18:00" } }] : [],
      usage: { inputTokens: 0, outputTokens: 0 },
      model: "mock",
    };
  },
};
