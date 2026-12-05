// This file is the page for the "/" route. It is a Server Component by default:
// it renders on the server and ships no JavaScript of its own to the browser.
export default function HomePage() {
  return (
    <main>
      <h1>Agent Console</h1>
      <p>Token streaming, cancellation, tool calls and traces for an LLM agent.</p>
    </main>
  );
}
