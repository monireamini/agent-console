// This file is the page for the "/" route. It is a Server Component by default:
// it renders on the server and ships no JavaScript of its own to the browser.
export default function HomePage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-xl font-medium">Agent Console</h1>
      <p className="mt-1 text-muted">
        Token streaming, cancellation, tool calls and traces for an LLM agent.
      </p>
    </main>
  );
}
