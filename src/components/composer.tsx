"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";

type ComposerProps = {
  isStreaming: boolean;
  onSend: (prompt: string) => void;
  onStop: () => void;
};

// Owns only the text in the box. Sending and stopping are decided by the parent (props),
// so this component does not know that a store exists.
export function Composer({ isStreaming, onSend, onStop }: ComposerProps) {
  const [text, setText] = useState("");
  const isEmpty = text.trim().length === 0;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isEmpty || isStreaming) return;
    onSend(text);
    setText("");
  }

  // Enter sends, Shift+Enter adds a new line. isComposing protects IME input (Persian, Japanese...).
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-composer border border-line bg-composer p-3 focus-within:border-line-focus"
    >
      <textarea
        aria-label="Message"
        placeholder="Ask the agent…"
        rows={2}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        className="w-full resize-none bg-transparent text-ink outline-none placeholder:text-muted"
      />
      <div className="mt-2 flex items-center justify-between text-sm text-muted">
        <span>{text.length} characters</span>
        {/* Separate keys: one DOM button must not turn from Stop into Send during a click. */}
        {isStreaming ? (
          <button
            key="stop"
            type="button"
            onClick={(event) => {
              event.preventDefault();
              onStop();
            }}
            className="rounded-chip bg-chip px-3 py-1 font-medium text-ink"
          >
            Stop
          </button>
        ) : (
          <button
            key="send"
            type="submit"
            disabled={isEmpty}
            className="rounded-chip bg-ink px-3 py-1 font-medium text-canvas disabled:opacity-40"
          >
            Send
          </button>
        )}
      </div>
    </form>
  );
}
