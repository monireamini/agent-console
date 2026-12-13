// Turns a byte stream into non-empty lines. A chunk can end in the middle of a line.
export async function* readLines(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<string, void, void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (line.trim() !== "") yield line;
      }
    }

    buffer += decoder.decode();
    if (buffer.trim() !== "") yield buffer;
  } finally {
    // Also runs when the consumer stops early.
    await reader.cancel().catch(() => undefined);
  }
}
