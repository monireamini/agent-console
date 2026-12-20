/**
 * @jest-environment node
 */
import type { AgentEvent } from "./events";
import type { ChatMessage } from "./ollama-client";
import { createOllamaProvider } from "./ollama-provider";

const CALC = 'TOOL: {"name":"calculator","args":{"expression":"12*7"}}';

// A fake Ollama: every request gets the next scripted reply. A reply that is null is a failure.
function scripted(...replies: (string | null)[]) {
  const requests: { messages: ChatMessage[] }[] = [];
  let next = 0;
  const send: typeof fetch = async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)) as { messages: ChatMessage[] });
    const reply = replies[next];
    next += 1;
    if (reply === null) return new Response("{}", { status: 500 });
    const body = [
      JSON.stringify({ message: { content: reply ?? "" }, done: false }),
      JSON.stringify({ message: { content: "" }, done: true }),
    ];
    return new Response(`${body.join("\n")}\n`);
  };
  return { send, requests };
}

async function run(
  send: typeof fetch,
  { reviewer = true, signal }: { reviewer?: boolean; signal?: AbortSignal } = {},
): Promise<AgentEvent[]> {
  const config = { baseUrl: "http://ollama", model: "tiny", fetch: send };
  const provider = createOllamaProvider(config, { reviewer });
  const events: AgentEvent[] = [];
  for await (const event of provider.run({ prompt: "Hi" }, { signal, idempotencyKey: null })) {
    events.push(event);
  }
  return events;
}

const types = (events: AgentEvent[]) => events.map((event) => event.type);
const textOf = (events: AgentEvent[], stepId?: string) =>
  events
    .flatMap((event) => (event.type === "token" && event.stepId === stepId ? [event.text] : []))
    .join("");

describe("the Ollama reviewer", () => {
  it("is off unless it is asked for", async () => {
    const { send, requests } = scripted("Hello");

    const events = await run(send, { reviewer: false });

    expect(requests).toHaveLength(1);
    expect(events.some((event) => event.type === "step_start")).toBe(false);
  });

  it("checks the finished answer in a step of its own", async () => {
    const { send, requests } = scripted("Paris is the capital.", "The answer looks right.");

    const events = await run(send);

    expect(types(events).filter((type) => type !== "token")).toEqual([
      "start",
      "step_start",
      "step_end",
      "done",
    ]);
    expect(events).toContainEqual({
      type: "step_start",
      stepId: "step-1",
      agent: "reviewer",
      label: "Checking the answer",
    });
    expect(textOf(events)).toBe("Paris is the capital.");
    expect(textOf(events, "step-1")).toBe("The answer looks right.");
    expect(events.at(-1)).toEqual({ type: "done", reason: "complete" });
    const asked = requests[1]?.messages.at(-1)?.content ?? "";
    expect(asked).toContain("Question: Hi");
    expect(asked).toContain("Paris is the capital.");
  });

  it("shows the reviewer what the tools returned", async () => {
    const { send, requests } = scripted(CALC, "It is 84.", "Correct.");

    const events = await run(send);

    expect(requests).toHaveLength(3);
    const asked = requests[2]?.messages.at(-1)?.content ?? "";
    expect(asked).toContain("The calculator says: 12*7 = 84");
    expect(asked).toContain("It is 84.");
    // The tool step is step-1, so the review is step-2.
    expect(textOf(events, "step-2")).toBe("Correct.");
  });

  it("keeps the answer when the review fails", async () => {
    const { send } = scripted("Fine.", null);

    const events = await run(send);

    expect(textOf(events)).toBe("Fine.");
    expect(textOf(events, "step-1")).toBe("The review could not be done.");
    expect(events.some((event) => event.type === "error")).toBe(false);
    expect(events.at(-1)).toEqual({ type: "done", reason: "complete" });
  });

  it("ends as aborted when the user stops during the review", async () => {
    const controller = new AbortController();
    const { send } = scripted("Fine.");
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

    expect(textOf(events)).toBe("Fine.");
    expect(events.slice(-2)).toEqual([
      { type: "step_end", stepId: "step-1" },
      { type: "done", reason: "aborted" },
    ]);
  });

  it("does not review an empty answer", async () => {
    const { send, requests } = scripted("");

    await run(send);

    expect(requests).toHaveLength(1);
  });

  it("does not review when the model fails", async () => {
    const bad = "TOOL: not json";
    const { send, requests } = scripted(bad, bad, "never used");

    const events = await run(send);

    expect(events.at(-1)).toMatchObject({ type: "error", code: "model_bad_output" });
    expect(requests).toHaveLength(2);
    expect(events.some((event) => event.type === "step_start" && event.agent === "reviewer")).toBe(
      false,
    );
  });
});
