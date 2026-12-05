import { render, screen } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { isActive, NavLinks } from "./nav-links";

jest.mock("next/navigation", () => ({ usePathname: jest.fn() }));

const mockedUsePathname = jest.mocked(usePathname);

describe("isActive", () => {
  it("matches the home link only on the home page", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/about", "/")).toBe(false);
  });

  it("matches a link on its own page and on the pages below it", () => {
    expect(isActive("/knowledge", "/knowledge")).toBe(true);
    expect(isActive("/chats/demo/trace", "/chats/demo")).toBe(true);
    expect(isActive("/about", "/knowledge")).toBe(false);
  });
});

describe("NavLinks", () => {
  it("marks only the link of the current page", () => {
    mockedUsePathname.mockReturnValue("/about");
    render(<NavLinks />);

    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });
});
