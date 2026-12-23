/**
 * @jest-environment node
 */
import { conversations } from "@/lib/conversations/conversation-repository";
import { OWNER_COOKIE } from "@/lib/conversations/owner";
import { POST } from "./route";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function post(body: object, key?: string, owner = ME) {
  return POST(
    new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { Cookie: `${OWNER_COOKIE}=${owner}`, ...(key && { "Idempotency-Key": key }) },
      body: JSON.stringify(body),
    }),
  );
}

// Reads the whole stream: the exchange is saved when the run ends.
async function ask(conversationId: string, prompt: string, key: string) {
  const response = await post({ prompt, conversationId }, key);
  await response.text();
  return response;
}

const saved = async (id: string) => (await conversations.get(ME, id))?.exchanges;

describe("POST /api/chat with a conversation", () => {
  it("saves the exchange under the idempotency key", async () => {
    const { id } = await conversations.create(ME);

    await ask(id, "Hi", "save-1");

    expect(await saved(id)).toMatchObject([
      { id: "save-1", prompt: "Hi", answer: { status: "done" } },
    ]);
  });

  it("does not save a replay again", async () => {
    const { id } = await conversations.create(ME);

    await ask(id, "Hi", "replay-1");
    const second = await ask(id, "Hi", "replay-1");

    expect(second.headers.get("Idempotency-Replayed")).toBe("true");
    expect(await saved(id)).toHaveLength(1);
  });

  it("replaces a failed exchange when it is retried", async () => {
    const { id } = await conversations.create(ME);

    await ask(id, "/busy-once", "retry-1");
    expect(await saved(id)).toMatchObject([{ answer: { status: "error", retryable: true } }]);

    await ask(id, "/busy-once", "retry-1");
    expect(await saved(id)).toMatchObject([{ answer: { status: "done" } }]);
  });

  it("answers 404 for an unknown conversation", async () => {
    const response = await post({ prompt: "Hi", conversationId: "missing" });

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "conversation_not_found" });
  });

  it("answers 404 for the conversation of another browser", async () => {
    const { id } = await conversations.create(ME);

    const response = await post({ prompt: "Hi", conversationId: id }, undefined, OTHER);

    expect(response.status).toBe(404);
    expect(await saved(id)).toEqual([]);
  });

  it("rejects a key that was used in another conversation", async () => {
    const first = await conversations.create(ME);
    const second = await conversations.create(ME);

    await ask(first.id, "Hi", "moved-1");
    const response = await ask(second.id, "Hi", "moved-1");

    expect(response.status).toBe(422);
    expect(await saved(second.id)).toEqual([]);
  });

  it("rejects a conversationId that is not a string", async () => {
    const response = await post({ prompt: "Hi", conversationId: 7 });

    expect(response.status).toBe(400);
  });
});
