import { MAX_PROMPT_LENGTH, parseChatRequest } from "./chat-request";

describe("parseChatRequest", () => {
  it("accepts a prompt and trims it", () => {
    expect(parseChatRequest({ prompt: "  hello  " })).toEqual({
      ok: true,
      value: { prompt: "hello" },
    });
  });

  it("rejects a body that is not an object", () => {
    for (const body of [null, "hello", 42]) {
      expect(parseChatRequest(body)).toEqual({ ok: false, error: expect.any(String) });
    }
  });

  it("rejects a missing or non-string prompt", () => {
    for (const body of [{}, { prompt: 1 }, []]) {
      expect(parseChatRequest(body)).toEqual({ ok: false, error: "prompt must be a string." });
    }
  });

  it("rejects an empty or whitespace-only prompt", () => {
    for (const prompt of ["", "   "]) {
      expect(parseChatRequest({ prompt })).toEqual({
        ok: false,
        error: "prompt must not be empty.",
      });
    }
  });

  it("rejects a prompt that is too long", () => {
    expect(parseChatRequest({ prompt: "a".repeat(MAX_PROMPT_LENGTH) }).ok).toBe(true);
    expect(parseChatRequest({ prompt: "a".repeat(MAX_PROMPT_LENGTH + 1) }).ok).toBe(false);
  });
});
