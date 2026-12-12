import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createConversation,
  deleteConversation,
  fetchConversations,
} from "../lib/conversations/conversation-client";
import { ConversationSidebar } from "./conversation-sidebar";

jest.mock("../lib/conversations/conversation-client");
// The names start with "mock": jest.mock may only use variables that do.
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockPathname = jest.fn(() => "/");
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => mockPathname(),
}));

const mockedFetch = jest.mocked(fetchConversations);
const mockedCreate = jest.mocked(createConversation);
const mockedDelete = jest.mocked(deleteConversation);
const hi = { id: "c1", title: "Hi", updatedAt: 1 };

// A new cache for every test. No retries, so an error shows at once.
function renderSidebar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(
    <QueryClientProvider client={client}>
      <ConversationSidebar />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockedFetch.mockReset();
  mockedCreate.mockReset();
  mockedDelete.mockReset();
  mockPush.mockReset();
  mockReplace.mockReset();
  mockPathname.mockReturnValue("/");
});

describe("ConversationSidebar", () => {
  it("shows loading, then a link for each conversation", async () => {
    mockedFetch.mockResolvedValue([{ id: "c1", title: "What is 2 + 2?", updatedAt: 1 }]);
    renderSidebar();

    expect(screen.getByRole("status")).toHaveTextContent("Loading conversations");
    expect(await screen.findByRole("link", { name: "What is 2 + 2?" })).toHaveAttribute(
      "href",
      "/chats/c1",
    );
  });

  it("says when there is nothing yet", async () => {
    mockedFetch.mockResolvedValue([]);
    renderSidebar();

    expect(await screen.findByText("No conversations yet.")).toBeInTheDocument();
  });

  it("shows an error and loads again on request", async () => {
    mockedFetch.mockRejectedValueOnce(new Error("down")).mockResolvedValue([]);
    renderSidebar();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load conversations.");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("No conversations yet.")).toBeInTheDocument();
  });

  it("creates a conversation and opens it", async () => {
    mockedFetch.mockResolvedValue([]);
    mockedCreate.mockResolvedValue({
      id: "c9",
      title: "New chat",
      createdAt: 1,
      updatedAt: 1,
      exchanges: [],
    });
    renderSidebar();

    await userEvent.click(screen.getByRole("button", { name: "New chat" }));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/chats/c9"));
  });

  it("removes a row at once, before the server answers", async () => {
    mockedFetch.mockResolvedValue([hi]);
    mockedDelete.mockReturnValue(new Promise<void>(() => {}));
    renderSidebar();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Hi" }));

    await waitFor(() => expect(screen.queryByRole("link", { name: "Hi" })).not.toBeInTheDocument());
  });

  it("brings the row back when the delete fails", async () => {
    mockedFetch.mockResolvedValue([hi]);
    mockedDelete.mockRejectedValue(new Error("down"));
    renderSidebar();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Hi" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not delete the chat.");
    expect(await screen.findByRole("link", { name: "Hi" })).toBeInTheDocument();
  });

  it("leaves a conversation that was deleted while open", async () => {
    mockPathname.mockReturnValue("/chats/c1");
    mockedFetch.mockResolvedValueOnce([hi]).mockResolvedValue([]);
    mockedDelete.mockResolvedValue(undefined);
    renderSidebar();

    await userEvent.click(await screen.findByRole("button", { name: "Delete Hi" }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
  });
});
