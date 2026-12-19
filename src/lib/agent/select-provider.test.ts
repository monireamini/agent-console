/**
 * @jest-environment node
 */
import { reviewerEnabled, selectProvider } from "./select-provider";

describe("selectProvider", () => {
  it.each([undefined, "", "mock"])("accepts %p as the mock agent", (value) => {
    expect(selectProvider(value).run).toEqual(expect.any(Function));
  });

  it("accepts ollama", () => {
    expect(selectProvider("ollama", {}).run).toEqual(expect.any(Function));
  });

  it("throws for an unknown name", () => {
    expect(() => selectProvider("olama")).toThrow('Unknown AGENT_PROVIDER "olama"');
  });
});

describe("reviewerEnabled", () => {
  it("is on only for OLLAMA_REVIEWER=1", () => {
    expect(reviewerEnabled({ OLLAMA_REVIEWER: "1" })).toBe(true);
    expect(reviewerEnabled({ OLLAMA_REVIEWER: " 1 " })).toBe(true);
    for (const value of [undefined, "", "0", "true"]) {
      expect(reviewerEnabled({ OLLAMA_REVIEWER: value })).toBe(false);
    }
  });
});
