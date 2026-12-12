import { render, screen, within } from "@testing-library/react";
import { DocumentList } from "./document-list";

describe("DocumentList", () => {
  it("shows each document with its sections", () => {
    render(<DocumentList documents={[{ id: "a", title: "Cancellation", sections: ["Intro"] }]} />);

    expect(screen.getByRole("heading", { name: "Cancellation" })).toBeInTheDocument();
    const sections = screen.getByRole("list", { name: "Sections of Cancellation" });
    expect(within(sections).getByText("Intro")).toBeInTheDocument();
  });
});
