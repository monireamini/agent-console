import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { streamChat } from "@/lib/agent/chat-client";
import type { AgentEvent } from "@/lib/agent/events";
import { useChatStore } from "@/lib/chat/chat-store";
import { ChatScreen } from "./chat-screen";

// A relative path: the "@/" alias does not work inside jest.mock strings.
jest.mock("../lib/agent/chat-client");

const mockedStreamChat = jest.mocked(streamChat);

const start: AgentEvent = { type: "start", runId: "r1" };
const workerStart: AgentEvent = {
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
const workerEnd: AgentEvent = { type: "step_end", stepId: "s1" };
const answer: AgentEvent = { type: "token", text: "The answer is 4." };
const reviewerStart: AgentEvent = {
  type: "step_start",
  stepId: "s2",
  agent: "reviewer",
  label: "Checking the answer",
};
const note: AgentEvent = { type: "token", text: "Checked it.", stepId: "s2" };
const reviewerEnd: AgentEvent = { type: "step_end", stepId: "s2" };
const complete: AgentEvent = { type: "done", reason: "complete" };

describe("ChatScreen reviewer", () => {
  // The store is a module-level singleton, so state would leak from one test to the next.
  beforeEach(() => {
    mockedStreamChat.mockReset();
    useChatStore.setState({ messages: [] });
  });

  afterEach(() => {
    useChatStore.getState().stop();
  });

  it("shows the reviewer's note in the trace, not in the answer", async () => {
    mockedStreamChat.mockImplementation(async function* () {
      yield start;
      yield workerStart;
      yield toolCall;
      yield toolResult;
      yield workerEnd;
      yield answer;
      yield reviewerStart;
      yield note;
      yield reviewerEnd;
      yield complete;
    });
    const user = userEvent.setup();
    render(<ChatScreen />);

    await user.type(screen.getByRole("textbox"), "what is 2+2");
    await user.click(screen.getByRole("button", { name: /send/i }));

    const reply = await screen.findByRole("article", { name: "Agent" });
    expect(await within(reply).findByText("The answer is 4.")).toBeInTheDocument();
    expect(reply).not.toHaveTextContent("Checked it.");

    const trace = screen.getByRole("complementary", { name: "Trace" });
    expect(await within(trace).findByText("Checking the answer")).toBeInTheDocument();
    expect(within(trace).getByText("reviewer · Done")).toBeInTheDocument();
    expect(within(trace).getByText("Checked it.")).toBeInTheDocument();
  });
});
