import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Agent Console",
  description: "A UI for LLM agents: streaming, cancellation, tool calls and traces.",
};

// The root layout wraps every page. It renders <html> and <body> once.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
