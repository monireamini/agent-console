// This file is the page for the "/" route. It is a Server Component by default:
// it renders on the server and ships no JavaScript of its own to the browser.
// Nothing here reads the request, so Next.js renders it once at build time (static).
import { ChatScreen } from "@/components/chat-screen";
import { RenderBadge } from "@/components/render-badge";
import { renderTime } from "@/lib/render-time";

export default function HomePage() {
  return (
    <main className="flex h-full flex-col px-4 py-3">
      <h1 className="sr-only">Agent Console</h1>
      {/* The shell is static. ChatScreen is the client island: rendered once on the server,
          then hydrated in the browser. The badge is a Server Component passed into it. */}
      <div className="min-h-96 flex-1">
        <ChatScreen footer={<RenderBadge mode="static" renderedAt={renderTime()} />} />
      </div>
    </main>
  );
}
