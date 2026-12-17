import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { streamChat } from "../lib/agent/chat-client";
import { createConversation } from "../lib/conversations/conversation-client";
import { HomeChat } from "./home-chat";

jest.mock("../lib/agent/chat-client");
jest.mock("../lib/conversations/conversation-client");
const mockPathname = jest.fn(() => "/");
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname() }));

const mockedStreamChat = jest.mocked(streamChat);
const mockedCreate = jest.mocked(createConversation);
const created = { id: "c9", title: "New chat", createdAt: 1, updatedAt: 1, exchanges: [] };

function renderHome() {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<HomeChat />, { wrapper });
}

const send = () => userEvent.type(screen.getByRole("textbox"), "hi{Enter}");

beforeEach(() => {
  mockPathname.mockReturnValue("/");
  mockedCreate.mockReset().mockResolvedValue(created);
  mockedStreamChat.mockReset().mockImplementation(async function* () {
    yield { type: "token", text: "Hello" };
    yield { type: "done", reason: "complete" };
  });
  jest.spyOn(window.history, "replaceState").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe("HomeChat", () => {
  it("creates the chat with the first message and changes the URL", async () => {
    renderHome();

    await send();

    expect(await screen.findByText("Hello")).toBeInTheDocument();
    expect(mockedStreamChat.mock.calls[0]?.[2]).toMatchObject({ conversationId: "c9" });
    expect(window.history.replaceState).toHaveBeenCalledWith(null, "", "/chats/c9");
  });

  it("is empty again after coming back to /", async () => {
    const { rerender } = renderHome();
    await send();
    await screen.findByText("Hello");

    mockPathname.mockReturnValue("/chats/c9");
    rerender(<HomeChat />);
    expect(screen.getByText("Hello")).toBeInTheDocument();
    mockPathname.mockReturnValue("/");
    rerender(<HomeChat />);

    expect(screen.getByText("Ask the agent anything")).toBeInTheDocument();
  });

  it("says when the chat cannot be created, without calling the agent", async () => {
    mockedCreate.mockRejectedValue(new Error("down"));
    renderHome();

    await send();

    // Two automatic retries with backoff come first.
    const alert = await screen.findByRole("alert", {}, { timeout: 3000 });
    expect(alert).toHaveTextContent("Could not create the chat.");
    expect(mockedStreamChat).not.toHaveBeenCalled();
  });
});
