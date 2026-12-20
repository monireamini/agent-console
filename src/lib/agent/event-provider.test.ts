import { parseAgentEvent } from "./ndjson-reader";

describe("the provider on a start event", () => {
  it("reads it", () => {
    expect(
      parseAgentEvent({ type: "start", runId: "r", provider: { name: "ollama", model: "tiny" } }),
    ).toEqual({ type: "start", runId: "r", provider: { name: "ollama", model: "tiny" } });
    expect(parseAgentEvent({ type: "start", runId: "r", provider: { name: "mock" } })).toEqual({
      type: "start",
      runId: "r",
      provider: { name: "mock" },
    });
  });

  it("still reads a start event without it", () => {
    expect(parseAgentEvent({ type: "start", runId: "r" })).toEqual({ type: "start", runId: "r" });
  });

  it("rejects a provider with the wrong shape", () => {
    for (const provider of [{ name: "other" }, { name: "ollama", model: 5 }, "ollama", null]) {
      expect(parseAgentEvent({ type: "start", runId: "r", provider })).toBeNull();
    }
  });
});
