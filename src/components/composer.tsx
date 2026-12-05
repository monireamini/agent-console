"use client";

import { useState, type FormEvent } from "react";

// A client component: "use client" marks the boundary where JavaScript is sent to the
// browser. The page around it stays a Server Component. This is an "island".
// It has no backend yet: sending just clears the box. Phase 2 connects it to the agent.
export function Composer() {
  const [text, setText] = useState("");
  const isEmpty = text.trim().length === 0;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isEmpty) return;
    setText("");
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
        className="w-full resize-none bg-transparent text-ink outline-none placeholder:text-muted"
      />
      <div className="mt-2 flex items-center justify-between text-sm text-muted">
        <span>{text.length} characters</span>
        <button
          type="submit"
          disabled={isEmpty}
          className="rounded-chip bg-ink px-3 py-1 font-medium text-canvas disabled:opacity-40"
        >
          Send
        </button>
      </div>
    </form>
  );
}
