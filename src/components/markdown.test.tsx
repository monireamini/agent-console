import { render, screen } from "@testing-library/react";
import { Markdown } from "./markdown";

describe("Markdown", () => {
  it("renders a heading, a list and bold text", () => {
    render(<Markdown text={"# Rules\n\n- **Be kind**\n- Have fun"} />);

    expect(screen.getByRole("heading", { level: 3, name: "Rules" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Be kind").tagName).toBe("STRONG");
  });

  it("renders a code block", () => {
    render(<Markdown text={["```ts", "const a = 1;", "```"].join("\n")} />);

    expect(screen.getByText("const a = 1;").tagName).toBe("CODE");
  });

  it("opens a web link in a new tab without giving the page away", () => {
    render(<Markdown text="See [docs](https://example.com)." />);

    const link = screen.getByRole("link", { name: "docs" });
    expect(link).toHaveAttribute("href", "https://example.com");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("shows a script link as text, not as a link", () => {
    render(<Markdown text="[x](javascript:alert(1))" />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("[x](javascript:alert(1))")).toBeInTheDocument();
  });

  it("shows HTML as text, never as elements", () => {
    const { container } = render(<Markdown text="<b>hi</b>" />);

    expect(screen.getByText("<b>hi</b>")).toBeInTheDocument();
    expect(container.querySelector("b")).toBeNull();
  });

  it("passes the plain text through renderText", () => {
    render(<Markdown text="a **b**" renderText={(plain) => plain.toUpperCase()} />);

    expect(screen.getByText("B").tagName).toBe("STRONG");
    expect(screen.getByText("A")).toBeInTheDocument();
  });
});
