/**
 * @jest-environment node
 */
import type { AgentEvent } from "@/lib/agent/events";
import { POST } from "./route";

describe("POST /api/chat provider", () => {
  it("tells who answers in the start event", async () => {
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        body: JSON.stringify({ prompt: "hello" }),
      }),
    );
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as AgentEvent);

    expect(events[0]).toMatchObject({ type: "start", provider: { name: "mock" } });
    expect(events.filter((event) => event.type === "start")).toHaveLength(1);
  });
});
