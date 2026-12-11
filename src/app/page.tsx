// This file is the page for the "/" route. It is a Server Component by default:
// it renders on the server and ships no JavaScript of its own to the browser.
// Nothing here reads the request, so Next.js renders it once at build time (static).
import { ChatScreen } from "@/components/chat-screen";
import { ConversationSidebar } from "@/components/conversation-sidebar";
import { RenderBadge } from "@/components/render-badge";
import { renderTime } from "@/lib/render-time";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <h1 className="text-xl font-medium">Agent Console</h1>
      <p className="mt-1 max-w-prose text-muted">
        Token streaming, cancellation, tool calls and traces for an LLM agent.
      </p>
      {/* The shell is static. ChatScreen is the client island: rendered once on the server,
          then hydrated in the browser so that the store and the box work. */}
      <div className="mt-4 flex h-[calc(100dvh-14rem)] min-h-96 gap-6">
        <ConversationSidebar />
        <div className="min-w-0 flex-1">
          <ChatScreen />
        </div>
      </div>
      <div className="mt-6">
        <RenderBadge mode="static" renderedAt={renderTime()} />
      </div>
    </main>
  );
}
