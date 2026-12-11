/**
 * @jest-environment node
 */
import { toExchange } from "./exchange";

describe("toExchange", () => {
  it("saves a finished run as done", () => {
    const exchange = toExchange("e1", "Hi", [
      { type: "token", text: "Hello" },
      { type: "done", reason: "complete" },
    ]);

    expect(exchange).toEqual({
      id: "e1",
      prompt: "Hi",
      answer: { text: "Hello", status: "done" },
    });
  });

  it("saves a run without a final event as stopped", () => {
    const exchange = toExchange("e1", "Hi", [{ type: "token", text: "Hel" }]);

    expect(exchange.answer).toEqual({ text: "Hel", status: "stopped" });
  });
});
