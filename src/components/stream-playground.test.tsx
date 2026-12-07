import { fireEvent, render, screen } from "@testing-library/react";
import { streamChat } from "@/lib/agent/chat-client";
import type { AgentEvent } from "@/lib/agent/events";
import { StreamPlayground } from "./stream-playground";

jest.mock("../lib/agent/chat-client");
const mockedStreamChat = jest.mocked(streamChat);

function fromList(list: AgentEvent[]) {
  return async function* () {
    for (const event of list) {
      yield event;
    }
  };
}

describe("StreamPlayground", () => {
  afterEach(() => {
    jest.resetAllMocks();
  });

  it("sends the prompt and shows the streamed answer", async () => {
    mockedStreamChat.mockImplementation(
      fromList([
        { type: "start", runId: "r1" },
        { type: "token", text: "Hello " },
        { type: "token", text: "world" },
        { type: "done", reason: "complete" },
      ]),
    );
    render(<StreamPlayground />);

    fireEvent.change(screen.getByRole("textbox", { name: "Prompt" }), {
      target: { value: "hi there" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Hello world")).toBeTruthy();
    expect(await screen.findByText("Status: done")).toBeTruthy();
    expect(mockedStreamChat).toHaveBeenCalledWith("hi there", expect.any(AbortSignal));
  });

  it("shows an error event as an alert", async () => {
    mockedStreamChat.mockImplementation(
      fromList([
        { type: "start", runId: "r1" },
        { type: "error", code: "agent_failed", message: "The agent failed." },
      ]),
    );
    render(<StreamPlayground />);

    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("The agent failed.");
    expect(await screen.findByText("Status: error")).toBeTruthy();
  });

  it("reports a stream that ends without a terminal event", async () => {
    mockedStreamChat.mockImplementation(
      fromList([
        { type: "start", runId: "r1" },
        { type: "token", text: "Half an answer" },
      ]),
    );
    render(<StreamPlayground />);

    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("connection closed");
  });

  it("stops the stream when Stop is clicked", async () => {
    mockedStreamChat.mockImplementation(async function* (_prompt, signal) {
      yield { type: "token", text: "partial" };
      await new Promise<never>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    });
    render(<StreamPlayground />);

    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("partial")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));

    expect(await screen.findByText("Status: stopped")).toBeTruthy();
  });

  it("uses separate buttons for Send and Stop, so a Stop click cannot submit the form", async () => {
    mockedStreamChat.mockImplementation(async function* (_prompt, signal) {
      yield { type: "token", text: "partial" };
      await new Promise<never>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    });
    render(<StreamPlayground />);

    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    const stopButton = await screen.findByRole("button", { name: "Stop" });
    fireEvent.click(stopButton);

    expect(await screen.findByText("Status: stopped")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send" })).not.toBe(stopButton);
    expect(mockedStreamChat).toHaveBeenCalledTimes(1);
  });
});
