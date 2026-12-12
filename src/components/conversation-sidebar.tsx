"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import {
  createConversation,
  deleteConversation,
  fetchConversations,
} from "@/lib/conversations/conversation-client";
import type { ConversationSummary } from "@/lib/conversations/conversation-repository";
import { conversationKeys } from "@/lib/conversations/query-keys";
import { ConversationList } from "./conversation-list";

const CHAT_PREFIX = "/chats/";

export function ConversationSidebar() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const activeId = pathname.startsWith(CHAT_PREFIX)
    ? pathname.slice(CHAT_PREFIX.length)
    : undefined;

  const { data, isError, refetch } = useQuery({
    queryKey: conversationKeys.all,
    queryFn: ({ signal }) => fetchConversations(signal),
  });

  // The server makes the id, so this one is not optimistic: wait, then open it.
  const create = useMutation({
    mutationFn: createConversation,
    onSuccess: (conversation) => {
      void queryClient.invalidateQueries({ queryKey: conversationKeys.all });
      router.push(`${CHAT_PREFIX}${conversation.id}`);
    },
  });

  // Optimistic: the row disappears at once, and comes back if the server refuses.
  const remove = useMutation({
    mutationFn: deleteConversation,
    onMutate: async (id) => {
      // An answer to an older request must not bring the row back.
      await queryClient.cancelQueries({ queryKey: conversationKeys.all, exact: true });
      const previous = queryClient.getQueryData<ConversationSummary[]>(conversationKeys.all);
      queryClient.setQueryData<ConversationSummary[]>(conversationKeys.all, (list) =>
        list?.filter((item) => item.id !== id),
      );
      return { previous };
    },
    onError: (_error, _id, context) => {
      queryClient.setQueryData(conversationKeys.all, context?.previous);
    },
    onSuccess: (_result, id) => {
      // The open conversation is gone, so leave it.
      if (id === activeId) router.replace("/");
    },
    // Success or not, ask the server for the truth.
    onSettled: () => queryClient.invalidateQueries({ queryKey: conversationKeys.all }),
  });

  return (
    <nav
      aria-label="Conversations"
      className="hidden min-h-0 flex-1 overflow-y-auto text-sm md:block"
    >
      <button
        type="button"
        onClick={() => create.mutate()}
        disabled={create.isPending}
        className="mb-3 flex w-full items-center gap-2 rounded-chip px-2 py-1 text-left hover:bg-chip disabled:opacity-60"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        New chat
      </button>
      <h2 className="mb-1 px-2 text-xs text-muted">Conversations</h2>
      {(create.isError || remove.isError) && (
        <p role="alert" className="mb-1 px-2 text-xs text-muted">
          {create.isError ? "Could not create a chat." : "Could not delete the chat."}
        </p>
      )}
      <ConversationList
        conversations={data}
        isError={isError}
        onRetry={() => void refetch()}
        onDelete={(id) => remove.mutate(id)}
        activeId={activeId}
      />
    </nav>
  );
}
