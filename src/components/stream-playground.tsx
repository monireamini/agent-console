"use client";

import { useEffect, useRef, useState } from "react";
import { streamChat } from "@/lib/agent/chat-client";
import { isTerminalEvent } from "@/lib/agent/events";

type Status = "idle" | "streaming" | "done" | "stopped" | "error";

export function StreamPlayground() {
  const [prompt, setPrompt] = useState("Explain streaming in one sentence");
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  async function send() {
    const controller = new AbortController();
    controllerRef.current = controller;
    setText("");
    setError(null);
    setStatus("streaming");

    let sawTerminalEvent = false;
    try {
      for await (const event of streamChat(prompt, controller.signal)) {
        if (isTerminalEvent(event)) sawTerminalEvent = true;

        switch (event.type) {
          case "start":
            break;
          case "token":
            setText((current) => current + event.text);
            break;
          case "done":
            setStatus(event.reason === "aborted" ? "stopped" : "done");
            break;
          case "error":
            setError(event.message);
            setStatus("error");
            break;
        }
      }

      if (!sawTerminalEvent) {
        setError("The connection closed before the answer was finished.");
        setStatus("error");
      }
    } catch (caught) {
      if (controller.signal.aborted) {
        setStatus("stopped");
      } else {
        setError(caught instanceof Error ? caught.message : "Something went wrong.");
        setStatus("error");
      }
    }
  }

  function stop() {
    controllerRef.current?.abort();
  }

  const isStreaming = status === "streaming";

  return (
    <div className="space-y-4">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <input
          aria-label="Prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          className="min-w-0 flex-1 rounded-composer border border-line bg-composer px-4 py-2 text-ink focus:border-line-focus focus:outline-none"
        />
        {/* Separate keys: one DOM button must not turn from Stop into Send during a click. */}
        {isStreaming ? (
          <button
            key="stop"
            type="button"
            onClick={(event) => {
              event.preventDefault();
              stop();
            }}
            className="rounded-chip bg-chip px-4 py-2 text-ink"
          >
            Stop
          </button>
        ) : (
          <button key="send" type="submit" className="rounded-chip bg-chip px-4 py-2 text-ink">
            Send
          </button>
        )}
      </form>

      <p className="min-h-24 rounded-bubble bg-bubble p-4 whitespace-pre-wrap text-ink">{text}</p>

      <p className="text-sm text-muted">Status: {status}</p>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
