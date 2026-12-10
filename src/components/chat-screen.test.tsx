import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { streamChat } from "@/lib/agent/chat-client";
import type { AgentEvent } from "@/lib/agent/events";
import { useChatStore } from "@/lib/chat/chat-store";
import { ChatScreen } from "./chat-screen";

// A relative path: the "@/" alias does not work inside jest.mock strings.
jest.mock("../lib/agent/chat-client");

const mockedStreamChat = jest.mocked(streamChat);

function events(list: AgentEvent[]) {
  return async function* () {
    for (const event of list) {
      yield event;
    }
  };
}

function untilAborted(signal?: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  });
}

function reply(text: string): AgentEvent[] {
  return [
    { type: "start", runId: "r1" },
    { type: "token", text },
    { type: "done", reason: "complete" },
  ];
}

describe("ChatScreen", () => {
  // The store is a module-level singleton, so state would leak from one test to the next.
  beforeEach(() => {
    mockedStreamChat.mockReset();
    useChatStore.setState({ messages: [] });
  });

  afterEach(() => {
    useChatStore.getState().stop();
  });

  it("starts with an empty state and a disabled Send button", () => {
    render(<ChatScreen />);

    expect(screen.getByText("Ask the agent anything")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send/i })).toBeDisabled();
  });

  it("sends a prompt and shows the streamed answer", async () => {
    mockedStreamChat.mockImplementation(events(reply("Hello world")));
    const user = userEvent.setup();
    render(<ChatScreen />);
    const box = screen.getByRole("textbox", { name: /message/i });

    await user.type(box, "hi{Enter}");

    expect(await screen.findByText("Hello world")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "You" })).toHaveTextContent("hi");
    expect(mockedStreamChat).toHaveBeenCalledWith(
      "hi",
      expect.any(AbortSignal),
      expect.objectContaining({ idempotencyKey: expect.any(String) }),
    );
    expect(box).toHaveValue("");
    expect(screen.getByRole("button", { name: /send/i })).toBeInTheDocument();
  });

  it("stops the answer and keeps the partial text", async () => {
    mockedStreamChat.mockImplementation(async function* (_prompt, signal) {
      yield { type: "start", runId: "r1" };
      yield { type: "token", text: "Partial" };
      await untilAborted(signal);
    });
    const user = userEvent.setup();
    render(<ChatScreen />);

    await user.type(screen.getByRole("textbox", { name: /message/i }), "hi{Enter}");
    expect(await screen.findByText("Partial")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /stop/i }));

    expect(await screen.findByText("Stopped")).toBeInTheDocument();
    expect(screen.getByText("Partial")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send/i })).toBeInTheDocument();
  });

  it("shows an error event as an alert", async () => {
    mockedStreamChat.mockImplementation(
      events([
        { type: "start", runId: "r1" },
        { type: "error", code: "agent_failed", message: "The agent failed." },
      ]),
    );
    const user = userEvent.setup();
    render(<ChatScreen />);

    await user.type(screen.getByRole("textbox", { name: /message/i }), "hi{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent("The agent failed.");
    expect(screen.getByRole("article", { name: "You" })).toHaveTextContent("hi");
  });

  it("shows a failed request as an alert", async () => {
    mockedStreamChat.mockImplementation(() => {
      throw new Error("Request failed with status 500.");
    });
    const user = userEvent.setup();
    render(<ChatScreen />);

    await user.type(screen.getByRole("textbox", { name: /message/i }), "hi{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent("Request failed with status 500.");
  });

  it("keeps earlier messages when a second prompt is sent", async () => {
    mockedStreamChat
      .mockImplementationOnce(events(reply("First answer")))
      .mockImplementationOnce(events(reply("Second answer")));
    const user = userEvent.setup();
    render(<ChatScreen />);
    const box = screen.getByRole("textbox", { name: /message/i });

    await user.type(box, "one{Enter}");
    await screen.findByText("First answer");
    await user.type(box, "two{Enter}");
    await screen.findByText("Second answer");

    expect(screen.getAllByRole("article").map((item) => item.getAttribute("aria-label"))).toEqual([
      "You",
      "Agent",
      "You",
      "Agent",
    ]);
  });
});
