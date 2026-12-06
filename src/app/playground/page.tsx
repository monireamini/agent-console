import { StreamPlayground } from "@/components/stream-playground";

export default function PlaygroundPage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-6">
      <h1 className="text-xl text-ink">Stream playground</h1>
      <p className="text-sm text-muted">
        A temporary page that calls POST /api/chat and shows tokens as they arrive. Phase 2 replaces
        it with the real chat UI.
      </p>
      <StreamPlayground />
    </div>
  );
}
