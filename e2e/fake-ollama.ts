// A small fake of Ollama's /api/chat and /api/embed for the tests (ADR 0018). It runs in the test process, plays
// the replies a test scripted, and records every request the app sent. No model is needed.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export type ChatRequest = {
  model?: string;
  messages?: { role: string; content: string }[];
  options?: { temperature?: number };
};

// One scripted answer of the fake model. Each request from the app uses the next one.
export type Script =
  // The pieces arrive one by one, then `done: true`.
  | { kind: "reply"; pieces: string[] }
  // Some pieces, then an error line in the middle of the stream (the status is already 200).
  | { kind: "reply-then-error"; pieces: string[]; error: string }
  // No stream at all, only a status such as 404 (model not installed).
  | { kind: "status"; status: number }
  // Some pieces, then the connection stays open until the app closes it (the user pressed Stop).
  | { kind: "hold"; pieces: string[] };

export const reply = (...pieces: string[]): Script => ({ kind: "reply", pieces });
export const replyThenError = (pieces: string[], error: string): Script => ({
  kind: "reply-then-error",
  pieces,
  error,
});
export const status = (code: number): Script => ({ kind: "status", status: code });
export const hold = (...pieces: string[]): Script => ({ kind: "hold", pieces });

export type FakeOllama = {
  readonly requests: ChatRequest[];
  // Connections the app closed before the fake finished its answer.
  readonly aborted: number;
  // Requests that came when no reply was left in the script.
  readonly unscripted: number;
  // Scripted replies that were never asked for.
  readonly remaining: number;
  // Every text the app asked to embed.
  readonly embedded: string[];
  script(...entries: Script[]): void;
  reset(): void;
  // The last "user" message of request number `index`, or "" when there is no such request.
  lastUser(index: number): string;
  close(): Promise<void>;
};

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

// A short wait, so that every piece is sent as its own chunk, as a real model does.
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 15));

const line = (content: string, done: boolean) =>
  `${JSON.stringify({ model: "fake-model", message: { role: "assistant", content }, done })}\n`;

// Not a real embedding: it counts words, so texts that share words point the same way.
function fakeVector(text: string): number[] {
  const vector = new Array<number>(256).fill(0);
  for (const word of text.toLowerCase().match(/[a-z]+/g) ?? []) {
    let hash = 0;
    for (const letter of word) hash = (hash * 31 + letter.charCodeAt(0)) % vector.length;
    vector[hash] = (vector[hash] ?? 0) + 1;
  }
  return vector;
}

export async function startFakeOllama(port: number): Promise<FakeOllama> {
  let queue: Script[] = [];
  let requests: ChatRequest[] = [];
  let aborted = 0;
  let unscripted = 0;
  let embedded: string[] = [];

  async function handle(request: IncomingMessage, response: ServerResponse) {
    // Embeddings need no script: the same text always gives the same vector.
    if (request.method === "POST" && request.url === "/api/embed") {
      const { input } = JSON.parse(await readBody(request)) as { input: string[] };
      embedded.push(...input);
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ embeddings: input.map(fakeVector) }));
      return;
    }

    if (request.method !== "POST" || request.url !== "/api/chat") {
      response.writeHead(404).end();
      return;
    }

    let body: ChatRequest;
    try {
      body = JSON.parse(await readBody(request)) as ChatRequest;
    } catch {
      response.writeHead(400).end();
      return;
    }
    requests.push(body);

    const next = queue.shift();
    if (!next) {
      unscripted += 1;
      response.writeHead(500).end('{"error":"no scripted reply left"}');
      return;
    }

    response.on("close", () => {
      if (!response.writableFinished) aborted += 1;
    });

    if (next.kind === "status") {
      response.writeHead(next.status).end('{"error":"scripted status"}');
      return;
    }

    response.writeHead(200, { "Content-Type": "application/x-ndjson" });
    for (const piece of next.pieces) {
      if (response.destroyed) return;
      response.write(line(piece, false));
      await pause();
    }
    if (next.kind === "reply-then-error") {
      response.end(`${JSON.stringify({ error: next.error })}\n`);
    } else if (next.kind === "reply") {
      response.end(line("", true));
    }
    // "hold": do nothing. The app closes the connection.
  }

  const server = createServer((request, response) => {
    void handle(request, response);
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });

  return {
    get requests() {
      return requests;
    },
    get aborted() {
      return aborted;
    },
    get unscripted() {
      return unscripted;
    },
    get remaining() {
      return queue.length;
    },
    get embedded() {
      return embedded;
    },
    script(...entries) {
      queue = [...entries];
    },
    reset() {
      queue = [];
      requests = [];
      aborted = 0;
      unscripted = 0;
      embedded = [];
    },
    lastUser(index) {
      const messages = requests[index]?.messages ?? [];
      return messages.findLast((message) => message.role === "user")?.content ?? "";
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
