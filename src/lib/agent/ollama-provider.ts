import type { Retriever } from "../rag/retriever";
import type { AgentEvent } from "./events";
import {
  OllamaError,
  streamCompletion,
  type ChatMessage,
  type OllamaConfig,
} from "./ollama-client";
import type { AgentInput, AgentProvider } from "./provider";
import { buildReviewMessages } from "./review-prompt";
import {
  buildExampleMessages,
  buildRepairPrompt,
  buildSystemPrompt,
  classifyStart,
  parseToolReply,
  TOOLS,
  type ReplyStart,
  type ToolSpec,
} from "./tool-protocol";
import { runTool, toolLabel } from "./tool-runner";

export const MAX_TOOL_CALLS = 3;

// What one request to the model gave back. An answer was already streamed to the user.
type Turn = { kind: "answer"; text: string } | { kind: "tool"; text: string } | { kind: "stopped" };

// One request to the model. An answer is streamed as it arrives. A tool call is held back until
// it is complete, because half of a JSON line is of no use.
async function* readTurn(
  config: OllamaConfig,
  messages: ChatMessage[],
  tools: ToolSpec[],
  signal?: AbortSignal,
): AsyncGenerator<AgentEvent, Turn, void> {
  let held = "";
  // Everything that was streamed to the user as the answer.
  let shown = "";
  let mode: ReplyStart = "undecided";

  for await (const piece of streamCompletion(config, messages, signal)) {
    if (signal?.aborted) return { kind: "stopped" };
    if (mode === "answer") {
      shown += piece;
      yield { type: "token", text: piece };
      continue;
    }
    held += piece;
    mode = classifyStart(held, tools);
    if (mode === "answer") {
      shown += held;
      yield { type: "token", text: held };
      held = "";
    }
  }

  if (signal?.aborted) return { kind: "stopped" };
  if (mode === "tool") return { kind: "tool", text: held };
  // Still undecided at the end: a very short reply, such as "TO". It is an answer.
  if (held !== "") yield { type: "token", text: held };
  return { kind: "answer", text: shown + held };
}

// A second model call that checks the finished answer. It is a step of its own in the trace,
// and its tokens belong to that step, as with the mock reviewer.
async function* reviewAnswer(
  config: OllamaConfig,
  messages: ChatMessage[],
  stepId: string,
  signal?: AbortSignal,
): AsyncGenerator<AgentEvent, void, void> {
  yield { type: "step_start", stepId, agent: "reviewer", label: "Checking the answer" };
  try {
    for await (const text of streamCompletion(config, messages, signal)) {
      if (signal?.aborted) break;
      yield { type: "token", text, stepId };
    }
  } catch (error) {
    // A stop is not a failure. A failed review must not spoil an answer the user already has.
    if (!signal?.aborted) {
      if (!(error instanceof OllamaError)) throw error;
      yield { type: "token", text: "The review could not be done.", stepId };
    }
  }
  yield { type: "step_end", stepId };
}

function badOutput(): AgentEvent {
  return {
    type: "error",
    code: "model_bad_output",
    message: "The model could not make a valid tool call. Try again.",
    retryable: true,
  };
}

async function* runOllama(
  config: OllamaConfig,
  input: AgentInput,
  signal?: AbortSignal,
  retriever?: Retriever,
  reviewer = false,
): AsyncGenerator<AgentEvent, void, void> {
  yield { type: "start", runId: crypto.randomUUID() };

  // Without a retriever the model is not told about the search tool, and cannot use it.
  const tools = retriever ? TOOLS : TOOLS.filter((tool) => tool.name !== "search_docs");
  const messages: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt(tools) },
    ...buildExampleMessages(tools),
    { role: "user", content: input.prompt },
  ];
  let toolCalls = 0;
  let steps = 0;
  let sourceCount = 0;
  let answer = "";
  // What the tools told the model. The reviewer checks the answer against it.
  const evidence: string[] = [];
  // True while we wait for the model to fix a tool line. It gets one try per tool call.
  let repairing = false;

  try {
    while (true) {
      const turn = yield* readTurn(config, messages, tools, signal);
      if (turn.kind === "answer") answer = turn.text;
      if (turn.kind !== "tool") break;

      // After the last allowed call the model was told to answer. Another tool line is a failure.
      if (toolCalls >= MAX_TOOL_CALLS) {
        yield badOutput();
        return;
      }

      const parsed = parseToolReply(turn.text, tools);
      if (!parsed.ok) {
        if (repairing) {
          yield badOutput();
          return;
        }
        repairing = true;
        steps += 1;
        const stepId = `step-${steps}`;
        yield { type: "step_start", stepId, agent: "worker", label: "Fixing the tool call" };
        yield { type: "step_end", stepId };
        messages.push(
          { role: "assistant", content: turn.text },
          { role: "user", content: buildRepairPrompt(parsed.problem, tools) },
        );
        continue;
      }
      repairing = false;

      toolCalls += 1;
      steps += 1;
      const stepId = `step-${steps}`;
      const callId = `call-${toolCalls}`;
      const { name, args } = parsed.call;
      yield { type: "step_start", stepId, agent: "worker", label: toolLabel(name) };
      yield { type: "tool_call", callId, stepId, name, args };

      const run = await runTool(parsed.call, retriever, sourceCount);
      // The user can also stop while the tool is running.
      if (signal?.aborted) {
        yield { type: "step_end", stepId };
        break;
      }

      sourceCount += run.sources?.length ?? 0;
      yield {
        type: "tool_result",
        callId,
        ok: run.ok,
        output: run.output,
        ...(run.sources && { sources: run.sources }),
      };
      yield { type: "step_end", stepId };
      evidence.push(run.forModel);

      const wrapUp =
        toolCalls >= MAX_TOOL_CALLS ? "\nNow answer in plain text. Do not use another tool." : "";
      messages.push(
        { role: "assistant", content: turn.text },
        { role: "user", content: run.forModel + wrapUp },
      );
    }

    // Only a finished answer is reviewed, not a stopped or an empty one.
    if (reviewer && answer.trim() !== "" && !signal?.aborted) {
      steps += 1;
      const review = buildReviewMessages(input.prompt, evidence, answer);
      yield* reviewAnswer(config, review, `step-${steps}`, signal);
    }
  } catch (error) {
    // A stop by the user is not a failure.
    if (!signal?.aborted) {
      if (!(error instanceof OllamaError)) throw error;
      const { code, message, retryable } = error;
      yield { type: "error", code, message, retryable };
      return;
    }
  }

  yield { type: "done", reason: signal?.aborted ? "aborted" : "complete" };
}

export type OllamaProviderOptions = {
  // A second model call checks each answer. It doubles the wait, so it is off by default.
  reviewer?: boolean;
};

export function createOllamaProvider(
  config: OllamaConfig,
  { reviewer = false }: OllamaProviderOptions = {},
): AgentProvider {
  return {
    info: { name: "ollama", model: config.model },
    run: (input, { signal, retriever }) => runOllama(config, input, signal, retriever, reviewer),
  };
}
