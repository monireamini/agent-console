const DELAYS_MS = [0, 250, 500];

// Decorative: the text next to it says what is happening.
export function ThinkingDots() {
  return (
    <span aria-hidden="true" className="inline-flex gap-[3.5px]">
      {DELAYS_MS.map((delay) => (
        <span
          key={delay}
          className="size-[3.5px] animate-thinking rounded-full bg-accent motion-reduce:animate-none"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}
