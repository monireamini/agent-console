/**
 * @jest-environment node
 */
import { conversations } from "@/lib/conversations/conversation-repository";
import { OWNER_COOKIE } from "@/lib/conversations/owner";
import { POST } from "./route";

const ME = "11111111-1111-4111-8111-111111111111";

describe("POST /api/chat when saving fails", () => {
  it("still finishes the answer", async () => {
    const { id } = await conversations.create(ME);
    const save = jest
      .spyOn(conversations, "saveExchange")
      .mockRejectedValueOnce(new Error("database down"));

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { Cookie: `${OWNER_COOKIE}=${ME}` },
        body: JSON.stringify({ prompt: "Hi", conversationId: id }),
      }),
    );
    const lines = (await response.text()).trim().split("\n");

    expect(save).toHaveBeenCalled();
    expect(JSON.parse(lines.at(-1) ?? "")).toMatchObject({ type: "done" });
  });
});
