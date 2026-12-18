"use client";

import { useState, useSyncExternalStore } from "react";
import { renderTime } from "@/lib/render-time";

// The time at which this component first rendered in the browser. On the server it is not
// known, so the server HTML shows "…". React uses the server value while it hydrates, then the
// browser value: that second render is the moment the chat box became ready.
export function ClientTime() {
  const [clock] = useState(() => {
    let time: string | null = null;
    return {
      // Nothing ever changes, so there is nothing to subscribe to.
      subscribe: () => () => {},
      // The same value on every call, as useSyncExternalStore needs.
      read: () => (time ??= renderTime()),
    };
  });
  const time = useSyncExternalStore(clock.subscribe, clock.read, () => null);

  return <span className="font-mono">{time ?? "…"}</span>;
}
