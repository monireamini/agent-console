import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { streamChat } from "@/lib/agent/chat-client";
import type { AgentEvent } from "@/lib/agent/events";
import { useChatStore } from "@/lib/chat/chat-store";
import { ChatScreen } from "./chat-screen";

// A relative path: the "@/" alias does not work inside jest.mock strings.
jest.mock("../lib/agent/chat-client");

const mockedStreamChat = jest.mocked(streamChat);

function untilAborted(signal?: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
  });
}

const start: AgentEvent = { type: "start", runId: "r1" };
const stepStart: AgentEvent = {
  type: "step_start",
  stepId: "s1",
  agent: "worker",
  label: "Using the calculator",
};
const toolCall: AgentEvent = {
  type: "tool_call",
  callId: "c1",
  stepId: "s1",
  name: "calculator",
  args: { expression: "2+2" },
};
const toolResult: AgentEvent = { type: "tool_result", callId: "c1", ok: true, output: "4" };
const stepEnd: AgentEvent = { type: "step_end", stepId: "s1" };
const answer: AgentEvent = { type: "token", text: "The answer is 4." };
const complete: AgentEvent = { type: "done", reason: "complete" };

async function ask(prompt: string) {
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox"), prompt);
  await user.click(screen.getByRole("button", { name: /send/i }));
  return user;
}

describe("ChatScreen trace", () => {
  // The store is a module-level singleton, so state would leak from one test to the next.
  beforeEach(() => {
    mockedStreamChat.mockReset();
    useChatStore.setState({ messages: [] });
  });

  afterEach(() => {
    useChatStore.getState().stop();
  });

  it("shows an empty trace before any run", () => {
    render(<ChatScreen />);

    const trace = screen.getByRole("complementary", { name: "Trace" });
    expect(within(trace).getByText("Agent steps and tool calls will appear here.")).toBeVisible();
  });

  it("shows a tool call as a card in the answer and as a step in the trace", async () => {
    mockedStreamChat.mockImplementation(async function* () {
      yield start;
      yield stepStart;
      yield toolCall;
      yield toolResult;
      yield stepEnd;
      yield answer;
      yield complete;
    });
    render(<ChatScreen />);

    await ask("what is 2+2");

    const reply = await screen.findByRole("article", { name: "Agent" });
    expect(await within(reply).findByText("The answer is 4.")).toBeInTheDocument();
    expect(within(reply).getByRole("group", { name: "Tool call: calculator" })).toBeInTheDocument();

    const trace = screen.getByRole("complementary", { name: "Trace" });
    expect(within(trace).getByText("Using the calculator")).toBeInTheDocument();
    expect(within(trace).getByText("worker · Done")).toBeInTheDocument();
  });

  it("marks the running call as stopped in the trace when the user presses Stop", async () => {
    mockedStreamChat.mockImplementation(async function* (_prompt, signal) {
      yield start;
      yield stepStart;
      yield toolCall;
      await untilAborted(signal);
    });
    render(<ChatScreen />);
    const trace = screen.getByRole("complementary", { name: "Trace" });

    const user = await ask("what is 2+2");
    expect(await within(trace).findByText("Using the calculator")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /stop/i }));

    expect(await within(trace).findByText("Stopped")).toBeInTheDocument();
  });
});
