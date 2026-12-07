import { parseChatRequest } from "@/lib/agent/chat-request";
import { runMockAgent } from "@/lib/agent/mock-agent";
import { eventsToNdjsonStream } from "@/lib/agent/ndjson";

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON." }, { status: 400 });
  }

  const parsed = parseChatRequest(body);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const events = runMockAgent(
    { prompt: parsed.value.prompt },
    { signal: request.signal, reviewer: true },
  );

  return new Response(eventsToNdjsonStream(events), {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
