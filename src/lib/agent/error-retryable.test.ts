/**
 * @jest-environment node
 */
import { parseAgentEvent, readEvents, StreamProtocolError } from "./ndjson-reader";

const base = { type: "error", code: "agent_failed", message: "Failed." };

describe("retryable on the error event", () => {
  it.each([true, false])("keeps retryable: %s", (retryable) => {
    expect(parseAgentEvent({ ...base, retryable })).toStrictEqual({ ...base, retryable });
  });

  it("does not add the field when the server did not send it", () => {
    expect(parseAgentEvent(base)).toStrictEqual(base);
  });

  it("rejects a value that is not a boolean", () => {
    expect(parseAgentEvent({ ...base, retryable: "yes" })).toBeNull();
  });

  it("makes the reader throw on a wrong value", async () => {
    const line = JSON.stringify({ ...base, retryable: 1 });
    const body = new Response(line).body as ReadableStream<Uint8Array>;

    await expect(readEvents(body).next()).rejects.toThrow(StreamProtocolError);
  });
});
