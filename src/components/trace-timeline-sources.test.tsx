import { render, screen } from "@testing-library/react";
import type { TraceStep } from "@/lib/chat/chat-store";
import { TraceTimeline } from "./trace-timeline";

const source = (id: string, score: number) => ({ id, title: id, snippet: "", score });

const searched: TraceStep = {
  stepId: "s1",
  agent: "worker",
  label: "Searching the documents",
  status: "done",
  toolCalls: [
    {
      callId: "c1",
      name: "search_docs",
      args: {},
      status: "success",
      sources: [source("first", 8), source("second", 2)],
    },
  ],
};

describe("TraceTimeline with sources", () => {
  it("shows each score compared with the best one", () => {
    render(<TraceTimeline steps={[searched]} />);

    expect(screen.getByText("· best match")).toBeInTheDocument();
    expect(screen.getByText("· 25%")).toBeInTheDocument();
  });
});
