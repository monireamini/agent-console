import Link from "next/link";
import type { ConversationSummary } from "@/lib/conversations/conversation-repository";

type ConversationListProps = {
  // Missing until the first successful load.
  conversations?: ConversationSummary[];
  isError: boolean;
  onRetry: () => void;
};

export function ConversationList({ conversations, isError, onRetry }: ConversationListProps) {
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
        <li key={id}>
          <Link
            href={`/chats/${id}`}
            className="block truncate rounded-chip px-2 py-1 hover:bg-chip"
          >
            {title}
          </Link>
        </li>
      ))}
    </ul>
  );
}
