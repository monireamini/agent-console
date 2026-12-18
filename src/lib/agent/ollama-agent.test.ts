/**
 * @jest-environment node
 */
import { knowledgeRetriever } from "../rag/knowledge-retriever";
import type { AgentEvent } from "./events";
import type { ChatMessage } from "./ollama-client";
import { MAX_TOOL_CALLS, createOllamaProvider } from "./ollama-provider";

const CALC = '{"name":"calculator","args":{"expression":"12*7"}}';
const tool = (json: string) => `TOOL: ${json}`;

// A fake Ollama. Every request gets the next scripted reply, cut into pieces of 3 characters,
// so the code that holds a reply back sees it in small parts, as it would from a real model.
function scripted(...replies: string[]) {
  const requests: { messages: ChatMessage[] }[] = [];
  let next = 0;
  const send: typeof fetch = async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)) as { messages: ChatMessage[] });
    const reply = replies[next] ?? "";
    next += 1;
    const lines = (reply.match(/[\s\S]{1,3}/g) ?? []).map((piece) =>
      JSON.stringify({ message: { content: piece }, done: false }),
    );
    lines.push(JSON.stringify({ message: { content: "" }, done: true }));
    return new Response(`${lines.join("\n")}\n`);
  };
  return { send, requests };
}

async function run(
  send: typeof fetch,
  { retriever = false, signal }: { retriever?: boolean; signal?: AbortSignal } = {},
): Promise<AgentEvent[]> {
  const provider = createOllamaProvider({ baseUrl: "http://ollama", model: "tiny", fetch: send });
  const options = {
    signal,
    idempotencyKey: null,
    ...(retriever && { retriever: knowledgeRetriever }),
  };
  const events: AgentEvent[] = [];
  for await (const event of provider.run({ prompt: "Hi" }, options)) events.push(event);
  return events;
}

const types = (events: AgentEvent[]) => events.map((event) => event.type);
const text = (events: AgentEvent[]) =>
  events.flatMap((event) => (event.type === "token" ? [event.text] : [])).join("");
const lastMessage = (request: { messages: ChatMessage[] } | undefined) =>
  request?.messages.at(-1)?.content ?? "";

describe("the Ollama agent", () => {
  it("answers without a tool and tells the model about the tools", async () => {
    const { send, requests } = scripted("Hello there");

    const events = await run(send);

    // The reply came in several pieces, and each one was streamed on its own.
    expect(types(events).filter((type) => type === "token").length).toBeGreaterThan(1);
    expect(text(events)).toBe("Hello there");
    expect(events.at(-1)).toEqual({ type: "done", reason: "complete" });
    expect(requests[0]?.messages[0]).toMatchObject({ role: "system" });
    expect(requests[0]?.messages[0]?.content).toContain("calculator");
    expect(requests[0]?.messages[0]?.content).not.toContain("search_docs");
  });

  it("streams an answer that starts like a tool line", async () => {
    const { send } = scripted("TOO hot today");

    expect(text(await run(send))).toBe("TOO hot today");
  });

  it("offers the search tool only when it has a retriever", async () => {
    const { send, requests } = scripted("Hi");

    await run(send, { retriever: true });

    expect(requests[0]?.messages[0]?.content).toContain("search_docs");
  });

  it("runs the calculator and gives the result back to the model", async () => {
    const { send, requests } = scripted(tool(CALC), "It is 84.");

    const events = await run(send);

    expect(types(events).filter((type) => type !== "token")).toEqual([
      "start",
      "step_start",
      "tool_call",
      "tool_result",
      "step_end",
      "done",
    ]);
    expect(events).toContainEqual({
      type: "tool_call",
      callId: "call-1",
      stepId: "step-1",
      name: "calculator",
      args: { expression: "12*7" },
    });
    expect(events).toContainEqual({
      type: "tool_result",
      callId: "call-1",
      ok: true,
      output: "84",
    });
    expect(text(events)).toBe("It is 84.");
    expect(requests[1]?.messages.at(-2)).toEqual({ role: "assistant", content: tool(CALC) });
    expect(lastMessage(requests[1])).toContain("84");
  });

  it("searches the documents and keeps the numbers going across searches", async () => {
    const search = tool('{"name":"search_docs","args":{"query":"idempotency key"}}');
    const { send, requests } = scripted(
      search,
      search,
      "An idempotency key makes a retry safe [1].",
    );

    const events = await run(send, { retriever: true });

    const results = events.flatMap((event) => (event.type === "tool_result" ? [event] : []));
    const count = results[0]?.sources?.length ?? 0;
    expect(count).toBeGreaterThan(0);
    expect(results[0]?.sources?.[0]?.id).toBe("errors-and-retries#idempotency-key");
    expect(results.map((result) => result.callId)).toEqual(["call-1", "call-2"]);
    expect(lastMessage(requests[1])).toContain("[1] ");
    expect(lastMessage(requests[2])).toContain(`[${count + 1}] `);
    expect(text(events)).toContain("[1]");
  });

  it("asks the model once to fix a tool line that does not work", async () => {
    const bad = tool('{"name":"calc","args":{"expression":"1+1"}}');
    const good = tool('{"name":"calculator","args":{"expression":"1+1"}}');
    const { send, requests } = scripted(bad, good, "Two.");

    const events = await run(send);

    const labels = events.flatMap((event) => (event.type === "step_start" ? [event.label] : []));
    expect(labels).toEqual(["Fixing the tool call", "Using the calculator"]);
    expect(lastMessage(requests[1])).toContain('no tool called "calc"');
    expect(text(events)).toBe("Two.");
    expect(events.at(-1)).toEqual({ type: "done", reason: "complete" });
  });

  it("gives up when the repair does not work either", async () => {
    const bad = tool("not json");
    const { send, requests } = scripted(bad, bad, "never used");

    const events = await run(send);

    expect(events.at(-1)).toMatchObject({
      type: "error",
      code: "model_bad_output",
      retryable: true,
    });
    expect(requests).toHaveLength(2);
  });

  it("stops after the allowed number of tool calls", async () => {
    const { send, requests } = scripted(
      ...Array.from({ length: MAX_TOOL_CALLS + 1 }, () => tool(CALC)),
    );

    const events = await run(send);

    expect(events.filter((event) => event.type === "tool_call")).toHaveLength(MAX_TOOL_CALLS);
    expect(lastMessage(requests[MAX_TOOL_CALLS])).toContain("Do not use another tool");
    expect(events.at(-1)).toMatchObject({ type: "error", code: "model_bad_output" });
  });

  it("ends as aborted when the user stops between two requests", async () => {
    const controller = new AbortController();
    const { send } = scripted(tool(CALC));
    let calls = 0;
    const stopping: typeof fetch = async (url, init) => {
      calls += 1;
      if (calls === 2) {
        controller.abort();
        throw new DOMException("Aborted", "AbortError");
      }
      return send(url, init);
    };

    const events = await run(stopping, { signal: controller.signal });

    expect(types(events)).toEqual([
      "start",
      "step_start",
      "tool_call",
      "tool_result",
      "step_end",
      "done",
    ]);
    expect(events.at(-1)).toEqual({ type: "done", reason: "aborted" });
  });

  it("reports a problem with Ollama as an error", async () => {
    const events = await run(async () => new Response("{}", { status: 500 }));

    expect(events.at(-1)).toMatchObject({ type: "error", code: "ollama_failed" });
  });
});
