import { fireEvent, render, screen } from "@testing-library/react";
import { ConversationDrawer } from "./conversation-drawer";

function setup() {
  render(
    <ConversationDrawer>
      <button type="button" data-closes-drawer>
        New chat
      </button>
      <button type="button">Delete</button>
    </ConversationDrawer>,
  );
  const menu = screen.getByRole("button", { name: "Open conversations" });
  fireEvent.click(menu);
  return menu;
}

describe("ConversationDrawer", () => {
  it("opens and moves the focus inside", () => {
    const menu = setup();

    expect(menu).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "New chat" })).toHaveFocus();
  });

  it("closes on a choice, but not on delete", () => {
    const menu = setup();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(menu).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(screen.getByRole("button", { name: "New chat" }));
    expect(menu).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on Escape and gives the focus back", () => {
    const menu = setup();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(menu).toHaveAttribute("aria-expanded", "false");
    expect(menu).toHaveFocus();
  });

  it("closes on a tap outside", () => {
    const menu = setup();

    fireEvent.click(screen.getByTestId("drawer-backdrop"));

    expect(menu).toHaveAttribute("aria-expanded", "false");
  });
});
