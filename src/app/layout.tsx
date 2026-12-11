import type { Metadata } from "next";
import type { ReactNode } from "react";
import { QueryProvider } from "@/components/query-provider";
import { Sidebar } from "@/components/sidebar";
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
        <QueryProvider>
          {/* A top bar on small screens, a left column from md up. */}
          <div className="flex h-dvh flex-col md:flex-row">
            <Sidebar />
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</div>
          </div>
        </QueryProvider>
      </body>
    </html>
  );
}
