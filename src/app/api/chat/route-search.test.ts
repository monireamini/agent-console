/**
 * @jest-environment node
 */
import type { AgentEvent } from "@/lib/agent/events";
import { POST } from "./route";

describe("POST /api/chat with document search", () => {
  it("cites the real documents", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        body: JSON.stringify({ prompt: "idempotency key" }),
      }),
    );
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as AgentEvent);
    const sources = events.flatMap((event) =>
      event.type === "tool_result" ? (event.sources ?? []) : [],
    );
    const answer = events.flatMap((event) => (event.type === "token" ? [event.text] : [])).join("");

    expect(sources[0]?.id).toBe("errors-and-retries#idempotency-key");
    expect(answer).toContain("[1]");
  });
});
