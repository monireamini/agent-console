"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// On a phone the conversations are a drawer behind a menu button. From `md` up they are always
// in the sidebar. It is one element for both, so the list is rendered only once.
export function ConversationDrawer({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // For a close without a choice: the focus goes back to where it came from.
  function dismiss() {
    setOpen(false);
    button.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("button, a")?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label="Open conversations"
        aria-expanded={open}
        aria-controls="conversation-drawer"
        onClick={() => setOpen(true)}
        className="absolute top-2 left-2 rounded-chip p-2 text-muted hover:text-ink md:hidden"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      {open && (
        <div
          data-testid="drawer-backdrop"
          aria-hidden="true"
          onClick={dismiss}
          className="fixed inset-0 z-10 bg-black/60 md:hidden"
        />
      )}
      <div
        ref={panel}
        id="conversation-drawer"
        // Choosing a chat or "New chat" closes the drawer. Deleting a chat does not.
        onClick={(event) => {
          if ((event.target as Element).closest("a, [data-closes-drawer]")) setOpen(false);
        }}
        className={`${open ? "flex" : "hidden"} fixed inset-y-0 left-0 z-20 w-72 max-w-[85vw] flex-col border-r border-line bg-sidebar p-3 md:static md:z-auto md:flex md:min-h-0 md:w-auto md:max-w-none md:flex-1 md:border-r-0 md:p-0`}
      >
        {children}
      </div>
    </>
  );
}
