import { fireEvent, render, screen } from "@testing-library/react";
import { TraceSheet } from "./trace-sheet";

const run = { id: "a1", prompt: "Hi", steps: [], requestId: "req-1" };

// jsdom has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});

describe("TraceSheet", () => {
  it("opens as a dialog with the trace of the answer", () => {
    render(<TraceSheet run={run} onClose={() => undefined} />);

    expect(screen.getByRole("dialog", { name: "Trace" })).toHaveTextContent("Request id: req-1");
  });

  it("closes with its button", () => {
    const onClose = jest.fn();
    render(<TraceSheet run={run} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Close trace" }));

    expect(onClose).toHaveBeenCalled();
  });
});
