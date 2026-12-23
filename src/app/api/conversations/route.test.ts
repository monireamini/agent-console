/**
 * @jest-environment node
 */
import { OWNER_COOKIE } from "@/lib/conversations/owner";
import { DELETE, GET as getOne } from "./[id]/route";
import { GET as getList, POST } from "./route";

const ENDPOINT = "http://localhost/api/conversations";
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const from = (cookie?: string) => new Request(ENDPOINT, { headers: { ...(cookie && { cookie }) } });

// Creates a conversation as a new browser, and returns what that browser now holds.
async function start() {
  const response = await POST(from());
  const { conversation } = await response.json();
  const cookie = response.headers.get("set-cookie")?.split(";")[0] ?? "";
  return { status: response.status, conversation, cookie };
}

describe("/api/conversations", () => {
  it("creates a conversation, then lists and returns it", async () => {
    const { status, conversation, cookie } = await start();

    expect(status).toBe(201);
    expect(cookie).toContain(`${OWNER_COOKIE}=`);
    const list = await (await getList(from(cookie))).json();
    expect(list.conversations).toEqual([
      { id: conversation.id, title: "New chat", updatedAt: conversation.updatedAt },
    ]);
    const one = await getOne(from(cookie), context(conversation.id));
    expect(await one.json()).toEqual({ conversation });
  });

  it("keeps the same id for a browser that has one", async () => {
    const { cookie } = await start();

    const second = await POST(from(cookie));

    expect(second.headers.get("set-cookie")).toContain(cookie);
    expect((await (await getList(from(cookie))).json()).conversations).toHaveLength(2);
  });

  it("hides a conversation from other browsers", async () => {
    const { conversation, cookie } = await start();
    const other = (await start()).cookie;

    for (const stranger of [from(), from(other)]) {
      expect((await getOne(stranger, context(conversation.id))).status).toBe(404);
      expect((await DELETE(stranger, context(conversation.id))).status).toBe(404);
    }
    expect((await (await getList(from())).json()).conversations).toEqual([]);
    expect((await getOne(from(cookie), context(conversation.id))).status).toBe(200);
  });

  it("deletes a conversation once", async () => {
    const { conversation, cookie } = await start();

    expect((await DELETE(from(cookie), context(conversation.id))).status).toBe(204);
    expect((await DELETE(from(cookie), context(conversation.id))).status).toBe(404);
  });

  it("answers 404 with a code for an unknown id", async () => {
    const response = await getOne(from(), context("missing"));

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "conversation_not_found" });
  });
});
