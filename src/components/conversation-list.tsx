import Link from "next/link";
import type { ConversationSummary } from "@/lib/conversations/conversation-repository";

type ConversationListProps = {
  // Missing until the first successful load.
  conversations?: ConversationSummary[];
  isError: boolean;
  onRetry: () => void;
  onDelete: (id: string) => void;
  // The conversation that is open, if any.
  activeId?: string;
};

export function ConversationList({
  conversations,
  isError,
  onRetry,
  onDelete,
  activeId,
}: ConversationListProps) {
  // Data comes first: an old list is more useful than an error from a later refresh.
  if (!conversations) {
    if (!isError) {
      return (
        <p role="status" className="px-2 text-xs text-muted">
          Loading conversations…
        </p>
      );
    }
    return (
      <div role="alert" className="px-2 text-xs text-muted">
        <p>Could not load conversations.</p>
        <button type="button" onClick={onRetry} className="mt-2 rounded-chip bg-chip px-3 py-1">
          Try again
        </button>
      </div>
    );
  }

  if (conversations.length === 0)
    return <p className="px-2 text-xs text-muted">No conversations yet.</p>;

  return (
    <ul className="space-y-1">
      {conversations.map(({ id, title }) => (
        <li key={id} className="group relative">
          <Link
            href={`/chats/${id}`}
            aria-current={id === activeId ? "page" : undefined}
            // Opening the open chat again would load it anew and stop its answer.
            onClick={(event) => {
              if (id === activeId) event.preventDefault();
            }}
            className={`block truncate rounded-chip py-1 pr-8 pl-2 hover:bg-chip ${
              id === activeId ? "bg-chip text-ink" : ""
            }`}
          >
            {title}
          </Link>
          {/* Shown on hover or keyboard focus, and always on a phone, which has no hover. */}
          <button
            type="button"
            aria-label={`Delete ${title}`}
            onClick={() => onDelete(id)}
            className="absolute top-1/2 right-1 -translate-y-1/2 rounded-chip p-1 text-muted opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:text-ink max-md:opacity-100"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 6h18" />
              <path d="M8 6V4h8v2" />
              <path d="M6 6l1 14h10l1-14" />
            </svg>
          </button>
        </li>
      ))}
    </ul>
  );
}
