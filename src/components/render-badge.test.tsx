import { render, screen } from "@testing-library/react";
import { RenderBadge } from "./render-badge";

// jest.mock is hoisted to the top, so the factory uses no variables from this file.
jest.mock("../lib/render-time", () => ({ renderTime: () => "12:34:56 UTC" }));

describe("RenderBadge", () => {
  it("shows how the page was rendered and when", () => {
    render(<RenderBadge mode="static" renderedAt="10:00:00 UTC" />);

    expect(screen.getByText("Static (SSG)")).toBeInTheDocument();
    expect(screen.getByText("10:00:00 UTC")).toBeInTheDocument();
    expect(screen.queryByText("Chat box (client)")).not.toBeInTheDocument();
  });

  it("also shows when the chat box became ready in the browser", () => {
    render(<RenderBadge mode="static" renderedAt="10:00:00 UTC" chatBox />);

    expect(screen.getByText("Chat box (client)")).toBeInTheDocument();
    expect(screen.getByText("12:34:56 UTC")).toBeInTheDocument();
    expect(screen.getByText("10:00:00 UTC")).toBeInTheDocument();
  });
});
