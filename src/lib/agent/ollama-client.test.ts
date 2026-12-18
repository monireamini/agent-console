/**
 * @jest-environment node
 */
import { streamCompletion, type ChatMessage } from "./ollama-client";

const messages: ChatMessage[] = [{ role: "user", content: "Hi" }];

function line(content: string, done = false): string {
  return `${JSON.stringify({ message: { role: "assistant", content }, done })}\n`;
}

function streamOf(...chunks: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    }),
  );
}

// Collects the text, also when the stream fails halfway.
async function read(send: typeof fetch, parts: string[] = []): Promise<string[]> {
  const config = { baseUrl: "http://ollama", model: "tiny", fetch: send };
  for await (const part of streamCompletion(config, messages)) parts.push(part);
  return parts;
}

describe("streamCompletion", () => {
  it("sends the request and joins lines that are split between chunks", async () => {
    const all = line("Hel") + line("lo") + line("", true);
    let request: { url: unknown; body: unknown } | undefined;
    const send: typeof fetch = async (url, init) => {
      request = { url, body: JSON.parse(String(init?.body)) };
      return streamOf(all.slice(0, 10), all.slice(10));
    };

    expect(await read(send)).toEqual(["Hel", "lo"]);
    expect(request).toEqual({
      url: "http://ollama/api/chat",
      body: { model: "tiny", messages, stream: true, options: { temperature: 0 } },
    });
  });

  it("says when Ollama is not running", async () => {
    const send: typeof fetch = async () => {
      throw new TypeError("fetch failed");
    };

    await expect(read(send)).rejects.toMatchObject({
      code: "ollama_unreachable",
      retryable: true,
    });
  });

  it("does not retry a missing model", async () => {
    const send: typeof fetch = async () => new Response("{}", { status: 404 });

    await expect(read(send)).rejects.toMatchObject({
      code: "model_not_found",
      retryable: false,
    });
  });

  it("fails on an error line in the middle of the stream", async () => {
    const send: typeof fetch = async () => streamOf(line("Hel"), '{"error":"boom"}\n');
    const parts: string[] = [];

    await expect(read(send, parts)).rejects.toMatchObject({ code: "ollama_failed" });
    expect(parts).toEqual(["Hel"]);
  });

  it("fails when the stream ends without done", async () => {
    const send: typeof fetch = async () => streamOf(line("Hel"));

    await expect(read(send)).rejects.toMatchObject({ code: "ollama_failed" });
  });
});
