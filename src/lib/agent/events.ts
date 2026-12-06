export type AgentStartEvent = { type: "start"; runId: string };

export type AgentTokenEvent = { type: "token"; text: string };

export type AgentDoneEvent = { type: "done"; reason: "complete" | "aborted" };

export type AgentErrorEvent = { type: "error"; code: string; message: string };

export type AgentEvent = AgentStartEvent | AgentTokenEvent | AgentDoneEvent | AgentErrorEvent;

export type AgentTerminalEvent = AgentDoneEvent | AgentErrorEvent;

export function isTerminalEvent(event: AgentEvent): event is AgentTerminalEvent {
  return event.type === "done" || event.type === "error";
}
