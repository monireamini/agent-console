import type { TraceStep } from "./answer";
import type { ChatMessage } from "./chat-store";

export type TraceRun = { id: string; prompt: string; steps: TraceStep[]; requestId?: string };

// One trace for each answer, titled with the question just before it. Answers with nothing to
// show are left out.
export function toTraceRuns(messages: ChatMessage[]): TraceRun[] {
  return messages.flatMap((message, index): TraceRun[] => {
    if (message.role !== "assistant") return [];
    const { id, steps = [], requestId } = message;
    if (steps.length === 0 && !requestId) return [];

    const question = messages[index - 1];
    const prompt = question?.role === "user" ? question.text : "";
    return [{ id, prompt, steps, ...(requestId && { requestId }) }];
  });
}
