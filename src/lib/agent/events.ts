export type AgentName = "worker" | "reviewer";

export type ToolArgs = Record<string, unknown>;

// One document chunk an answer relies on. The first source of a result is cited as [1].
export type Source = { id: string; title: string; snippet: string; score: number };

// Which provider is answering, for the label under an answer. The route adds it, not the provider.
export type ProviderInfo = { name: "mock" | "ollama"; model?: string };

// `provider` is optional: an old client drops a field it does not know, and shows no label.
export type AgentStartEvent = { type: "start"; runId: string; provider?: ProviderInfo };

export type AgentTokenEvent = { type: "token"; text: string; stepId?: string };

export type AgentDoneEvent = { type: "done"; reason: "complete" | "aborted" };

export type AgentErrorEvent = {
  type: "error";
  code: string;
  message: string;
  // May the client try the same request again? A missing value means no.
  retryable?: boolean;
};

export type AgentStepStartEvent = {
  type: "step_start";
  stepId: string;
  agent: AgentName;
  label: string;
};

export type AgentStepEndEvent = { type: "step_end"; stepId: string };

export type AgentToolCallEvent = {
  type: "tool_call";
  callId: string;
  stepId: string;
  name: string;
  args: ToolArgs;
};

export type AgentToolResultEvent = {
  type: "tool_result";
  callId: string;
  ok: boolean;
  output: string;
  // Only set by tools that search documents.
  sources?: Source[];
};

export type AgentEvent =
  | AgentStartEvent
  | AgentTokenEvent
  | AgentDoneEvent
  | AgentErrorEvent
  | AgentStepStartEvent
  | AgentStepEndEvent
  | AgentToolCallEvent
  | AgentToolResultEvent;

export type AgentEventType = AgentEvent["type"];

export type AgentTerminalEvent = AgentDoneEvent | AgentErrorEvent;

const EVENT_TYPES: Record<AgentEventType, true> = {
  start: true,
  token: true,
  done: true,
  error: true,
  step_start: true,
  step_end: true,
  tool_call: true,
  tool_result: true,
};

export function isKnownEventType(type: string): type is AgentEventType {
  return Object.prototype.hasOwnProperty.call(EVENT_TYPES, type);
}

export function isTerminalEvent(event: AgentEvent): event is AgentTerminalEvent {
  return event.type === "done" || event.type === "error";
}
