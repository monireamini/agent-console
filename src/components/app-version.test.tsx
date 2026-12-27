import { render, screen } from "@testing-library/react";
import { AppVersion } from "./app-version";

describe("AppVersion", () => {
  it("links a deployed commit to GitHub", () => {
    render(<AppVersion version="0.1.0" sha="a1b2c3d4e5f6" />);

    expect(screen.getByRole("link", { name: "Commit a1b2c3d" })).toHaveAttribute(
      "href",
      "https://github.com/monireamini/agent-console/commit/a1b2c3d4e5f6",
    );
  });

  it("says dev outside a deploy, without a link", () => {
    render(<AppVersion version="0.1.0" sha="dev" />);

    expect(screen.getByText(/dev/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
