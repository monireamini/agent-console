import type { AgentEvent } from "./events";

export type AgentInput = { prompt: string };

export type MockAgentOptions = {
  signal?: AbortSignal;
  delayMs?: number;
  runId?: string;
  failAfterTokens?: number;
};

export function buildMockReply(prompt: string): string {
  return `You asked: "${prompt}". This is a mock agent, streaming its answer token by token.`;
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
  const { signal, delayMs = 40, runId = crypto.randomUUID(), failAfterTokens } = options;

  yield { type: "start", runId };

  let sent = 0;
  for (const text of tokenize(buildMockReply(input.prompt))) {
    if (sent === failAfterTokens) {
      yield { type: "error", code: "agent_failed", message: "The mock agent failed on purpose." };
      return;
    }
    await sleep(delayMs, signal);
    if (signal?.aborted) break;
    yield { type: "token", text };
    sent += 1;
  }

  yield { type: "done", reason: signal?.aborted ? "aborted" : "complete" };
}
