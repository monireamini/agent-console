// A Server Component: it has no state and no events, so it ships no JavaScript.
// It explains how the page around it was rendered and shows when that happened.
const MODES = {
  static: {
    label: "Static (SSG)",
    note: "Rendered once at build time. The time stays the same until the next build.",
  },
  isr: {
    label: "ISR, revalidate 60 s",
    note: "Built once, then re-rendered in the background. A visit after 60 s still gets the old page.",
  },
  ssr: {
    label: "SSR, on every request",
    note: "Rendered on the server for each visit. The time is the moment you loaded the page.",
  },
} as const;

export type RenderMode = keyof typeof MODES;

type RenderBadgeProps = {
  mode: RenderMode;
  renderedAt: string;
};

export function RenderBadge({ mode, renderedAt }: RenderBadgeProps) {
  const { label, note } = MODES[mode];

  return (
    <aside
      aria-label="Rendering info"
      className="w-full max-w-3xl rounded-chip bg-chip px-3 py-2 text-xs"
    >
      <p>
        <span className="font-medium">{label}</span>
        <span className="text-muted"> · rendered at </span>
        <span className="font-mono">{renderedAt}</span>
      </p>
      <p className="mt-1 text-muted">{note}</p>
    </aside>
  );
}
