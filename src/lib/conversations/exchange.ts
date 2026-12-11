import type { AgentEvent } from "@/lib/agent/events";
import { applyEvent, stopAnswer, type Answer } from "@/lib/chat/answer";
import type { Exchange } from "./conversation-repository";

// Builds what the history keeps from the events of one run.
export function toExchange(id: string, prompt: string, events: AgentEvent[]): Exchange {
  const answer = events.reduce<Answer>(applyEvent, { text: "", status: "streaming" });
  // No final event means the run was cut off.
  return { id, prompt, answer: answer.status === "streaming" ? stopAnswer(answer) : answer };
}
