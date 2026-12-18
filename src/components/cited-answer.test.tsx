import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Source } from "@/lib/agent/events";
import { CitedAnswer } from "./cited-answer";

const sources: Source[] = [
  { id: "a#one", title: "A › One", snippet: "First snippet.", score: 2 },
  { id: "a#two", title: "A › Two", snippet: "Second snippet.", score: 1 },
];

const chips = () => screen.queryAllByRole("button", { name: /^Show source/ });

describe("CitedAnswer", () => {
  it("makes a chip only for a marker that has a source", () => {
    render(<CitedAnswer text="Yes [1] and arr[0] and [7]" sources={sources} />);

    expect(chips()).toHaveLength(1);
    expect(screen.getByText(/arr\[0\] and \[7\]/)).toBeInTheDocument();
  });

  it("keeps the chips inside markdown", () => {
    render(<CitedAnswer text={"- **Yes** [1]"} sources={sources} />);

    expect(chips()).toHaveLength(1);
    expect(screen.getAllByRole("listitem")[0]).toContainElement(chips()[0] ?? null);
  });

  it("keeps the markers as text without sources", () => {
    render(<CitedAnswer text="Yes [1]" sources={[]} />);

    expect(screen.getByText("Yes [1]")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Sources" })).not.toBeInTheDocument();
  });

  it("opens and closes a snippet from the list", async () => {
    const user = userEvent.setup();
    render(<CitedAnswer text="Yes" sources={sources} />);
    const row = screen.getByRole("button", { name: /A › One/ });

    expect(screen.queryByText("First snippet.")).not.toBeInTheDocument();
    await user.click(row);
    expect(screen.getByText("First snippet.")).toBeInTheDocument();
    await user.click(row);
    expect(screen.queryByText("First snippet.")).not.toBeInTheDocument();
  });

  it("opens the matching source from a chip", async () => {
    const user = userEvent.setup();
    render(<CitedAnswer text="Yes [2]" sources={sources} />);

    await user.click(screen.getByRole("button", { name: "Show source 2" }));

    expect(screen.getByRole("button", { name: /A › Two/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByText("Second snippet.")).toBeInTheDocument();
  });
});
