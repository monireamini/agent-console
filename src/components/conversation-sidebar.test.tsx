import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fetchConversations } from "../lib/conversations/conversation-client";
import { ConversationSidebar } from "./conversation-sidebar";

jest.mock("../lib/conversations/conversation-client");

const mockedFetch = jest.mocked(fetchConversations);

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
});
