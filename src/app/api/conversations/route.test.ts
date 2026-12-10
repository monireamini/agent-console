/**
 * @jest-environment node
 */
import { DELETE, GET as getOne } from "./[id]/route";
import { GET as getList, POST } from "./route";

const request = new Request("http://localhost/api/conversations");
const context = (id: string) => ({ params: Promise.resolve({ id }) });

describe("/api/conversations", () => {
  it("creates a conversation, then lists and returns it", async () => {
    const created = await POST();
    const { conversation } = await created.json();

    expect(created.status).toBe(201);
    const list = await getList().json();
    expect(list.conversations).toEqual([
      { id: conversation.id, title: "New chat", updatedAt: conversation.updatedAt },
    ]);
    const one = await getOne(request, context(conversation.id));
    expect(await one.json()).toEqual({ conversation });
  });

  it("deletes a conversation once", async () => {
    const { conversation } = await POST().json();

    expect((await DELETE(request, context(conversation.id))).status).toBe(204);
    expect((await DELETE(request, context(conversation.id))).status).toBe(404);
  });

  it("answers 404 with a code for an unknown id", async () => {
    const response = await getOne(request, context("missing"));

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "conversation_not_found" });
  });
});
