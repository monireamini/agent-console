import type { Retriever } from "../rag/retriever";
import { calculate, findExpression, type CalculatorResult } from "./calculator";
import type { AgentErrorEvent, AgentEvent } from "./events";
import type { AgentInput } from "./provider";
import { searchDocs } from "./search-docs";

export type { AgentInput };

export type MockAgentOptions = {
  signal?: AbortSignal;
  delayMs?: number;
  runId?: string;
  failAfterTokens?: number;
  reviewer?: boolean;
  // Turns on document search for prompts without a calculation.
  retriever?: Retriever;
  // Turns on the failure commands. `failed` remembers which keys have already failed once.
  failures?: { key: string | null; failed: Set<string> };
};

type Failure = {
  once: boolean;
  // null means right after `start`.
  afterTokens: number | null;
  error: AgentErrorEvent;
};

function failure(
  once: boolean,
  afterTokens: number | null,
  code: string,
  retryable: boolean,
  message: string,
): Failure {
  return { once, afterTokens, error: { type: "error", code, message, retryable } };
}

const COMMANDS = new Map<string, Failure>([
  ["/busy-once", failure(true, null, "agent_busy", true, "The agent is busy.")],
  ["/crash-once", failure(true, 2, "agent_crashed", true, "The agent crashed.")],
  ["/fail", failure(false, 2, "agent_refused", false, "The agent cannot answer this.")],
]);

function findFailure(prompt: string, failures: MockAgentOptions["failures"]): Failure | null {
  if (!failures) return null;
  const [command = ""] = prompt.split(/\s+/);
  const found = COMMANDS.get(command);
  if (!found) return null;
  const alreadyFailed = found.once && failures.key !== null && failures.failed.has(failures.key);
  return alreadyFailed ? null : found;
}

export function buildMockReply(prompt: string): string {
  return `You asked: "${prompt}". This is a mock agent, streaming its answer token by token.`;
}

export function buildMockReview(expression: string, result: CalculatorResult): string {
  return result.ok
    ? `Checked the calculation: ${expression} = ${result.output}. The answer matches.`
    : `The calculator failed (${result.output}). The answer says so honestly.`;
}

function tokenize(text: string): string[] {
  return text.match(/\S+\s*/g) ?? [];
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      resolve();
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function* runMockAgent(
  input: AgentInput,
  options: MockAgentOptions = {},
): AsyncGenerator<AgentEvent, void, void> {
  const {
    signal,
    delayMs = 40,
    runId = crypto.randomUUID(),
    failAfterTokens,
    reviewer = false,
    retriever,
    failures,
  } = options;

  const planned = findFailure(input.prompt, failures);
  function remember() {
    if (planned?.once && failures && failures.key !== null) failures.failed.add(failures.key);
  }

  yield { type: "start", runId };

  if (planned && planned.afterTokens === null) {
    remember();
    yield planned.error;
    return;
  }

  let reply = buildMockReply(input.prompt);
  let review: string | null = null;

  const expression = findExpression(input.prompt);
  if (expression !== null) {
    await sleep(delayMs, signal);
    if (signal?.aborted) {
      yield { type: "done", reason: "aborted" };
      return;
    }

    yield { type: "step_start", stepId: "step-1", agent: "worker", label: "Using the calculator" };
    yield {
      type: "tool_call",
      callId: "call-1",
      stepId: "step-1",
      name: "calculator",
      args: { expression },
    };

    await sleep(delayMs, signal);
    if (signal?.aborted) {
      yield { type: "step_end", stepId: "step-1" };
      yield { type: "done", reason: "aborted" };
      return;
    }

    const result = calculate(expression);
    yield { type: "tool_result", callId: "call-1", ok: result.ok, output: result.output };
    yield { type: "step_end", stepId: "step-1" };
    reply = result.ok
      ? `The answer is ${result.output}.`
      : `I could not calculate that: ${result.output}`;
    if (reviewer) review = buildMockReview(expression, result);
  } else if (retriever) {
    await sleep(delayMs, signal);
    if (signal?.aborted) {
      yield { type: "done", reason: "aborted" };
      return;
    }

    yield {
      type: "step_start",
      stepId: "step-1",
      agent: "worker",
      label: "Searching the documents",
    };
    yield {
      type: "tool_call",
      callId: "call-1",
      stepId: "step-1",
      name: "search_docs",
      args: { query: input.prompt },
    };

    await sleep(delayMs, signal);
    const found = signal?.aborted ? null : await searchDocs(retriever, input.prompt);
    // The user can also stop while the search is running.
    if (!found || signal?.aborted) {
      yield { type: "step_end", stepId: "step-1" };
      yield { type: "done", reason: "aborted" };
      return;
    }

    yield {
      type: "tool_result",
      callId: "call-1",
      ok: found.ok,
      output: found.output,
      ...(found.sources && { sources: found.sources }),
    };
    yield { type: "step_end", stepId: "step-1" };
    reply = found.reply ?? reply;
  }

  let sent = 0;
  for (const text of tokenize(reply)) {
    if (planned && sent === planned.afterTokens) {
      remember();
      yield planned.error;
      return;
    }
    if (sent === failAfterTokens) {
      yield { type: "error", code: "agent_failed", message: "The mock agent failed on purpose." };
      return;
    }
    await sleep(delayMs, signal);
    if (signal?.aborted) break;
    yield { type: "token", text };
    sent += 1;
  }

  if (review !== null && !signal?.aborted) {
    yield {
      type: "step_start",
      stepId: "step-2",
      agent: "reviewer",
      label: "Checking the answer",
    };
    for (const text of tokenize(review)) {
      await sleep(delayMs, signal);
      if (signal?.aborted) break;
      yield { type: "token", text, stepId: "step-2" };
    }
    yield { type: "step_end", stepId: "step-2" };
  }

  yield { type: "done", reason: signal?.aborted ? "aborted" : "complete" };
}
