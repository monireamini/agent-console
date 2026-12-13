/**
 * @jest-environment node
 */
import { selectProvider } from "./select-provider";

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
