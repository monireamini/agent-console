/**
 * @jest-environment node
 */
import { knowledgeRetriever } from "../rag/knowledge-retriever";
import type { AgentEvent } from "./events";
import type { ChatMessage } from "./ollama-client";
import { createOllamaProvider } from "./ollama-provider";

// A fake Ollama: every request gets the next scripted reply.
function scripted(...replies: string[]) {
  const requests: { messages: ChatMessage[] }[] = [];
  let next = 0;
  const send: typeof fetch = async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)) as { messages: ChatMessage[] });
    const reply = replies[next] ?? "";
    next += 1;
    const body = [
      JSON.stringify({ message: { content: reply }, done: false }),
      JSON.stringify({ message: { content: "" }, done: true }),
    ];
    return new Response(`${body.join("\n")}\n`);
  };
  return { send, requests };
}

async function run(send: typeof fetch): Promise<AgentEvent[]> {
  const provider = createOllamaProvider({ baseUrl: "http://ollama", model: "tiny", fetch: send });
  const options = { idempotencyKey: null, retriever: knowledgeRetriever };
  const events: AgentEvent[] = [];
  for await (const event of provider.run({ prompt: "Hi" }, options)) events.push(event);
  return events;
}

describe("the Ollama agent with a model that imitates tools", () => {
  it("sends the examples before the question", async () => {
    const { send, requests } = scripted("Hello");

    await run(send);

    const messages = requests[0]?.messages ?? [];
    expect(messages.length).toBeGreaterThan(5);
    expect(messages[0]?.role).toBe("system");
    expect(messages.at(-1)).toEqual({ role: "user", content: "Hi" });
  });

  it("repairs a tool call in the wrong format instead of showing it as an answer", async () => {
    const search = 'TOOL: {"name":"search_docs","args":{"query":"stop"}}';
    const { send } = scripted(
      'SEARCH_DOCS: "When the user presses Stop, it ends."',
      search,
      "Done.",
    );

    const events = await run(send);

    const labels = events.flatMap((event) => (event.type === "step_start" ? [event.label] : []));
    const answer = events.flatMap((event) => (event.type === "token" ? [event.text] : []));
    expect(labels).toEqual(["Fixing the tool call", "Searching the documents"]);
    expect(answer.join("")).toBe("Done.");
  });
});
