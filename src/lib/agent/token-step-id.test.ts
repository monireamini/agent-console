/**
 * @jest-environment node
 */
import { parseAgentEvent } from "./ndjson-reader";

describe("parseAgentEvent: token with a stepId", () => {
  it("keeps the stepId of a token that belongs to a step", () => {
    expect(parseAgentEvent({ type: "token", text: "Checked", stepId: "s2" })).toEqual({
      type: "token",
      text: "Checked",
      stepId: "s2",
    });
  });

  it("gives a token without a stepId no stepId at all", () => {
    const event = parseAgentEvent({ type: "token", text: "Hello" });

    expect(event).toEqual({ type: "token", text: "Hello" });
    expect(event && "stepId" in event).toBe(false);
  });

  it("rejects a stepId that is not a string", () => {
    expect(parseAgentEvent({ type: "token", text: "Hello", stepId: 2 })).toBeNull();
  });
});
