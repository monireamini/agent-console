import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ConversationChat } from "@/components/conversation-chat";
import { RenderBadge } from "@/components/render-badge";
import { conversations } from "@/lib/conversations/conversation-repository";
import { OWNER_COOKIE, toOwner } from "@/lib/conversations/owner";
import { conversationKeys } from "@/lib/conversations/query-keys";
import { renderTime } from "@/lib/render-time";

// Render on the server for every visit, never at build time.
export const dynamic = "force-dynamic";

type ChatPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ChatPage({ params }: ChatPageProps) {
  const { id } = await params;
  // On the server we read the repository directly, without an HTTP call to ourselves.
  const owner = toOwner((await cookies()).get(OWNER_COOKIE)?.value);
  const conversation = owner ? await conversations.get(owner, id) : undefined;
  if (!conversation) notFound();

  // A cache for this request only. Its content travels to the browser inside the HTML.
  const queryClient = new QueryClient();
  queryClient.setQueryData(conversationKeys.detail(id), conversation);

  return (
    <main className="flex h-full flex-col px-4 py-3">
      <h1 className="sr-only">{conversation.title}</h1>
      <div className="min-h-96 flex-1">
        <HydrationBoundary state={dehydrate(queryClient)}>
          <ConversationChat
            id={id}
            footer={<RenderBadge mode="ssr" renderedAt={renderTime()} chatBox />}
          />
        </HydrationBoundary>
      </div>
    </main>
  );
}
