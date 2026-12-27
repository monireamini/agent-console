import { parseChatRequest } from "@/lib/agent/chat-request";
import type { AgentEvent } from "@/lib/agent/events";
import {
  createIdempotencyStore,
  isValidIdempotencyKey,
  recordRun,
  replayRun,
} from "@/lib/agent/idempotency-store";
import { eventsToNdjsonStream } from "@/lib/agent/ndjson";
import { withProviderInfo } from "@/lib/agent/provider";
import { selectProvider } from "@/lib/agent/select-provider";
import { assertNever } from "@/lib/assert-never";
import { conversations } from "@/lib/conversations/conversation-repository";
import { toExchange } from "@/lib/conversations/exchange";
import { readOwner } from "@/lib/conversations/owner";
import { selectRetriever } from "@/lib/rag/knowledge-retriever";

// In memory, so it works for one server process only (ADR 0011).
const idempotency = createIdempotencyStore();
// AGENT_PROVIDER chooses who answers (ADR 0014).
const provider = selectProvider(process.env.AGENT_PROVIDER);
const retriever = selectRetriever(process.env);

type ErrorBody = { error: string; code?: string; retryable?: boolean };

function log(requestId: string, outcome: string) {
  if (process.env.NODE_ENV !== "test") console.info(`[chat] ${requestId} ${outcome}`);
}

export async function POST(request: Request): Promise<Response> {
  const requestId = crypto.randomUUID();

  function fail(status: number, body: ErrorBody): Response {
    log(requestId, `${status} ${body.code ?? body.error}`);
    return Response.json(body, { status, headers: { "X-Request-Id": requestId } });
  }

  function stream(events: AsyncIterable<AgentEvent>, replayed = false): Response {
    log(requestId, replayed ? "replay" : "run");
    return new Response(eventsToNdjsonStream(events), {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
        "X-Request-Id": requestId,
        ...(replayed && { "Idempotency-Replayed": "true" }),
      },
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, { error: "Body must be valid JSON." });
  }

  const parsed = parseChatRequest(body);
  if (!parsed.ok) return fail(400, { error: parsed.error });

  const key = request.headers.get("Idempotency-Key");
  if (key !== null && !isValidIdempotencyKey(key)) {
    return fail(400, {
      error: "Idempotency-Key is not valid.",
      code: "invalid_idempotency_key",
      retryable: false,
    });
  }

  const { prompt, conversationId } = parsed.value;
  const owner = readOwner(request);
  if (conversationId && !(owner && (await conversations.get(owner, conversationId)))) {
    return fail(404, {
      error: "Conversation not found.",
      code: "conversation_not_found",
      retryable: false,
    });
  }

  const run = () => {
    const events = withProviderInfo(
      provider.run(
        { prompt },
        { signal: request.signal, retriever, idempotencyKey: key },
      ),
      provider.info,
    );
    if (!conversationId || !owner) return events;
    // Saved when the run ends. The same key gives the same id, so a retry replaces it.
    return recordRun(events, async (seen) => {
      // The answer is already on its way, so a failed save is logged, not sent.
      try {
        await conversations.saveExchange(
          owner,
          conversationId,
          toExchange(key ?? requestId, prompt, seen),
        );
      } catch (error) {
        log(requestId, `save failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
  };
  if (key === null) return stream(run());

  // A key belongs to one prompt in one conversation.
  const fingerprint = JSON.stringify([conversationId ?? null, prompt]);
  const result = idempotency.begin(key, fingerprint);
  switch (result.kind) {
    case "run":
      return stream(recordRun(run(), (events) => idempotency.finish(key, events)));
    case "replay":
      return stream(replayRun(result.events), true);
    case "in_progress":
      return fail(409, {
        error: "This request is still running.",
        code: "request_in_progress",
        retryable: true,
      });
    case "key_reused":
      return fail(422, {
        error: "This Idempotency-Key was used with a different prompt.",
        code: "idempotency_key_reused",
        retryable: false,
      });
    default:
      return assertNever(result);
  }
}
