/**
 * @jest-environment node
 */
import { fetchConversations } from "./conversation-client";

afterEach(() => {
  jest.restoreAllMocks();
});

describe("fetchConversations", () => {
  it("returns the list", async () => {
    const conversations = [{ id: "c1", title: "Hi", updatedAt: 1 }];
    jest.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ conversations }));

    await expect(fetchConversations()).resolves.toEqual(conversations);
  });

  it("rejects on an HTTP error", async () => {
    jest.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 500 }));

    await expect(fetchConversations()).rejects.toThrow("500");
  });
});
