import type { ProviderInfo } from "@/lib/agent/events";
import { providerLabel } from "@/lib/chat/provider-label";

// A small line under a finished answer: who made it.
export function ProviderLabel({
  provider,
  reviewed,
}: {
  provider: ProviderInfo;
  reviewed: boolean;
}) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted">
      <span aria-hidden="true" className="size-[5px] rounded-full bg-accent" />
      {providerLabel(provider, reviewed)}
    </p>
  );
}
