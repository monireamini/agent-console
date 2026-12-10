/**
 * @jest-environment node
 */
import { streamChat, type StreamChatOptions } from "./chat-client";

const done = '{"type":"done","reason":"complete"}\n';

async function drain(options?: StreamChatOptions) {
  for await (const event of streamChat("hello", undefined, options)) {
    void event;
  }
}

describe("streamChat retries", () => {
  afterEach(() => jest.restoreAllMocks());

  it("sends the idempotency key and reports the request id", async () => {
    const fetchSpy = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response(done, { headers: { "X-Request-Id": "req-1" } }));
    const ids: string[] = [];

    await drain({ idempotencyKey: "key-1", onRequestId: (id) => ids.push(id) });

    expect(fetchSpy.mock.calls[0]?.[1]?.headers).toMatchObject({ "Idempotency-Key": "key-1" });
    expect(ids).toEqual(["req-1"]);
  });

  it.each([
    [409, true],
    [500, true],
    [400, false],
    [422, false],
  ])("marks status %i as retryable: %s", async (status, retryable) => {
    jest.spyOn(global, "fetch").mockResolvedValue(new Response("{}", { status }));

    await expect(drain()).rejects.toMatchObject({ retryable });
  });

  it("marks a network failure as retryable", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new TypeError("fetch failed"));

    await expect(drain()).rejects.toMatchObject({ retryable: true });
  });

  it("marks a stream that breaks as retryable", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.error(new TypeError("network error"));
      },
    });
    jest.spyOn(global, "fetch").mockResolvedValue(new Response(body));

    await expect(drain()).rejects.toMatchObject({ retryable: true });
  });
});
