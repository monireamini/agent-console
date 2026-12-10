/**
 * @jest-environment node
 */
import { POST } from "./route";

function chatRequest(prompt: string, key: string): Request {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify({ prompt }),
  });
}

describe("POST /api/chat failures", () => {
  it("runs again with the same key after a retryable error", async () => {
    const first = await POST(chatRequest("/crash-once hi", "crash-key"));
    const firstText = await first.text();
    const second = await POST(chatRequest("/crash-once hi", "crash-key"));

    expect(firstText).toContain('"code":"agent_crashed"');
    expect(second.headers.get("Idempotency-Replayed")).toBeNull();
    expect(await second.text()).toContain('"reason":"complete"');
  });

  it("replays a non-retryable error", async () => {
    const first = await POST(chatRequest("/fail hi", "fail-key"));
    const firstText = await first.text();
    const second = await POST(chatRequest("/fail hi", "fail-key"));

    expect(second.headers.get("Idempotency-Replayed")).toBe("true");
    expect(await second.text()).toBe(firstText);
  });
});
