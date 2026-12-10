/**
 * @jest-environment node
 */
import { POST } from "./route";

function chatRequest(prompt: string, key?: string, signal?: AbortSignal): Request {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: key === undefined ? {} : { "Idempotency-Key": key },
    body: JSON.stringify({ prompt }),
    signal,
  });
}

describe("POST /api/chat request id and idempotency", () => {
  it("gives every response its own X-Request-Id, also a 400", async () => {
    const ok = await POST(chatRequest("hello"));
    const bad = await POST(chatRequest(""));
    await ok.body?.cancel();

    expect(ok.headers.get("X-Request-Id")).toBeTruthy();
    expect(bad.headers.get("X-Request-Id")).toBeTruthy();
    expect(bad.headers.get("X-Request-Id")).not.toBe(ok.headers.get("X-Request-Id"));
  });

  it("returns 400 for a key that is not valid", async () => {
    const response = await POST(chatRequest("hello", "not a key"));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "invalid_idempotency_key" });
  });

  it("replays a finished run without running the agent again", async () => {
    const first = await POST(chatRequest("hello", "replay-key"));
    const firstText = await first.text();
    const second = await POST(chatRequest("hello", "replay-key"));

    expect(first.headers.get("Idempotency-Replayed")).toBeNull();
    expect(second.headers.get("Idempotency-Replayed")).toBe("true");
    // The same runId proves that these are the stored events.
    expect(await second.text()).toBe(firstText);
  });

  it("returns 409 while the run is going, and runs again after it is cancelled", async () => {
    const first = await POST(chatRequest("hello", "busy-key"));
    const second = await POST(chatRequest("hello", "busy-key"));

    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({ code: "request_in_progress", retryable: true });

    await first.body?.cancel();
    const third = await POST(chatRequest("hello", "busy-key"));

    expect(third.status).toBe(200);
    expect(third.headers.get("Idempotency-Replayed")).toBeNull();
    await third.body?.cancel();
  });

  it("returns 422 when the key is used for another prompt", async () => {
    const first = await POST(chatRequest("hello", "reused-key"));
    await first.text();
    const second = await POST(chatRequest("bye", "reused-key"));

    expect(second.status).toBe(422);
    expect(await second.json()).toMatchObject({ code: "idempotency_key_reused" });
  });

  it("runs again after an aborted run", async () => {
    const first = await POST(chatRequest("hello", "abort-key", AbortSignal.abort()));
    await first.text();
    const second = await POST(chatRequest("hello", "abort-key"));
    await second.body?.cancel();

    expect(second.status).toBe(200);
    expect(second.headers.get("Idempotency-Replayed")).toBeNull();
  });
});
