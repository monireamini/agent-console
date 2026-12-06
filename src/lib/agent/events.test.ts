import { isTerminalEvent } from "./events";

describe("isTerminalEvent", () => {
  it("is true for done and error events", () => {
    expect(isTerminalEvent({ type: "done", reason: "complete" })).toBe(true);
    expect(isTerminalEvent({ type: "error", code: "x", message: "boom" })).toBe(true);
  });

  it("is false for start and token events", () => {
    expect(isTerminalEvent({ type: "start", runId: "r1" })).toBe(false);
    expect(isTerminalEvent({ type: "token", text: "hi" })).toBe(false);
  });
});
