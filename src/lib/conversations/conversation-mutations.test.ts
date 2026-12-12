/**
 * @jest-environment node
 */
import { createConversation, deleteConversation } from "./conversation-client";

afterEach(() => {
  jest.restoreAllMocks();
});

describe("conversation mutations", () => {
  it("creates a conversation with POST", async () => {
    const conversation = { id: "c1", title: "New chat", createdAt: 1, updatedAt: 1, exchanges: [] };
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({ conversation }, { status: 201 }));

    await expect(createConversation()).resolves.toEqual(conversation);
    expect(fetchSpy).toHaveBeenCalledWith("/api/conversations", { method: "POST" });
  });

  it("treats a missing conversation as deleted", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 404 }));

    await expect(deleteConversation("c1")).resolves.toBeUndefined();
  });

  it("rejects when the server fails", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 500 }));

    await expect(deleteConversation("c1")).rejects.toThrow("500");
  });
});
