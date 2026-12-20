import { providerLabel } from "./provider-label";

describe("providerLabel", () => {
  it("names the model and the provider", () => {
    expect(providerLabel({ name: "ollama", model: "gemma3:4b" }, false)).toBe("gemma3:4b · Ollama");
  });

  it("names the mock agent", () => {
    expect(providerLabel({ name: "mock" }, false)).toBe("Mock agent");
  });

  it("says reviewed only when asked to", () => {
    expect(providerLabel({ name: "ollama", model: "tiny" }, true)).toBe("tiny · Ollama · reviewed");
    expect(providerLabel({ name: "mock" }, true)).toBe("Mock agent · reviewed");
  });
});
