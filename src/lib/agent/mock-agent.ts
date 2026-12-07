import { calculate, findExpression, type CalculatorResult } from "./calculator";
import type { AgentEvent } from "./events";

export type AgentInput = { prompt: string };

export type MockAgentOptions = {
  signal?: AbortSignal;
  delayMs?: number;
  runId?: string;
  failAfterTokens?: number;
  reviewer?: boolean;
};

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
  } = options;

  yield { type: "start", runId };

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
  }

  let sent = 0;
  for (const text of tokenize(reply)) {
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
