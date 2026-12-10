import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { streamChat } from "@/lib/agent/chat-client";
import { useChatStore } from "@/lib/chat/chat-store";
import { ChatScreen } from "./chat-screen";

jest.mock("../lib/agent/chat-client");

const mockedStreamChat = jest.mocked(streamChat);

async function sendHi() {
  const user = userEvent.setup();
  render(<ChatScreen />);
  await user.type(screen.getByRole("textbox", { name: /message/i }), "hi{Enter}");
  return user;
}

describe("ChatScreen retries", () => {
  beforeEach(() => {
    mockedStreamChat.mockReset();
    useChatStore.setState({ messages: [] });
  });

  it("replaces a failed answer when Retry is pressed", async () => {
    mockedStreamChat
      .mockImplementationOnce(async function* (_prompt, _signal, options) {
        options?.onRequestId?.("req-1");
        yield { type: "token", text: "Half" };
        yield { type: "error", code: "agent_crashed", message: "Crashed.", retryable: true };
      })
      .mockImplementationOnce(async function* () {
        yield { type: "token", text: "Full answer" };
        yield { type: "done", reason: "complete" };
      });

    const user = await sendHi();
    expect(await screen.findByRole("alert")).toHaveTextContent("Crashed.");
    const trace = screen.getByRole("complementary", { name: "Trace" });
    expect(within(trace).getByText("Request id: req-1")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Full answer")).toBeInTheDocument();
    expect(screen.queryByText("Half")).not.toBeInTheDocument();
    expect(screen.getByText("Answered on attempt 2")).toBeInTheDocument();
    expect(mockedStreamChat).toHaveBeenCalledTimes(2);
  });

  it("offers no Retry for an error that is not retryable", async () => {
    mockedStreamChat.mockImplementation(async function* () {
      yield { type: "error", code: "agent_refused", message: "Refused.", retryable: false };
    });

    await sendHi();

    expect(await screen.findByRole("alert")).toHaveTextContent("Refused.");
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });
});
