"use client";

import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MAX_PROMPT_LENGTH } from "@/lib/agent/chat-request";

// The count stays hidden until the limit is close.
const SHOW_COUNT_FROM = MAX_PROMPT_LENGTH - 500;

// Icons are decoration: the button's aria-label is its name.
const ICON_BUTTON = "grid size-8 shrink-0 place-items-center rounded-chip text-ink hover:bg-chip";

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
  const boxRef = useRef<HTMLTextAreaElement>(null);

  // Grow with the text. Reset first, so the box can also shrink. CSS sets the maximum.
  // A layout effect runs before the browser paints, so the old height never flashes.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight}px`;
  }, [text]);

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
      className="flex items-end gap-2 rounded-composer border border-line bg-composer py-2 pr-2 pl-4 focus-within:border-line-focus"
    >
      <textarea
        ref={boxRef}
        aria-label="Message"
        placeholder="Ask the agent…"
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        className="max-h-48 min-w-0 flex-1 resize-none bg-transparent py-1 text-ink outline-none placeholder:text-muted"
      />
      {text.length >= SHOW_COUNT_FROM && (
        <span className="py-1 text-xs text-muted">
          {text.length} / {MAX_PROMPT_LENGTH}
        </span>
      )}
      {/* Separate keys: one DOM button must not turn from Stop into Send during a click. */}
      {isStreaming ? (
        <button
          key="stop"
          type="button"
          aria-label="Stop"
          onClick={(event) => {
            event.preventDefault();
            onStop();
          }}
          className={ICON_BUTTON}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="currentColor">
            <rect x="5" y="5" width="14" height="14" rx="3" />
          </svg>
        </button>
      ) : (
        <button
          key="send"
          type="submit"
          aria-label="Send"
          disabled={isEmpty}
          className={`${ICON_BUTTON} disabled:opacity-40`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 5v6a3 3 0 0 1-3 3H5" />
            <path d="m9 10-4 4 4 4" />
          </svg>
        </button>
      )}
    </form>
  );
}
