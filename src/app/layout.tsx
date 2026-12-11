import type { Metadata } from "next";
import type { ReactNode } from "react";
import { NavLinks } from "@/components/nav-links";
import { QueryProvider } from "@/components/query-provider";
import "@fontsource/instrument-sans/400.css";
import "@fontsource/instrument-sans/500.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agent Console",
  description: "A UI for LLM agents: streaming, cancellation, tool calls and traces.",
};

// The root layout wraps every page. It renders <html> and <body> once.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-canvas font-sans text-ink antialiased">
        <NavLinks />
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
