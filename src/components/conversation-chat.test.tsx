import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { streamChat } from "../lib/agent/chat-client";
import { fetchConversation } from "../lib/conversations/conversation-client";
import { ConversationChat } from "./conversation-chat";

jest.mock("../lib/agent/chat-client");
jest.mock("../lib/conversations/conversation-client");

const mockedStreamChat = jest.mocked(streamChat);

const saved = {
  id: "c1",
  title: "Hi",
  createdAt: 1,
  updatedAt: 1,
  exchanges: [{ id: "e1", prompt: "Hi", answer: { text: "Hello", status: "done" as const } }],
};

// The cache starts filled, as it does after the server's hydration.
function renderChat() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(["conversations", "c1"], saved);
  const invalidate = jest.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <ConversationChat id="c1" />
    </QueryClientProvider>,
  );
  return { invalidate };
}

beforeEach(() => {
  mockedStreamChat.mockReset();
  jest.mocked(fetchConversation).mockResolvedValue(saved);
});

describe("ConversationChat", () => {
  it("shows the saved messages", () => {
    renderChat();

    expect(screen.getByRole("article", { name: "You" })).toHaveTextContent("Hi");
    expect(screen.getByRole("article", { name: "Agent" })).toHaveTextContent("Hello");
  });

  it("sends into this conversation and refreshes after the answer", async () => {
    mockedStreamChat.mockImplementation(async function* () {
      yield { type: "token", text: "Again" };
      yield { type: "done", reason: "complete" };
    });
    const { invalidate } = renderChat();

    await userEvent.type(screen.getByRole("textbox"), "more{Enter}");

    expect(await screen.findByText("Again")).toBeInTheDocument();
    expect(mockedStreamChat.mock.calls[0]?.[2]).toMatchObject({ conversationId: "c1" });
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ["conversations"] }));
  });
});
