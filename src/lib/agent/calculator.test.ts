/**
 * @jest-environment node
 */
import { calculate, findExpression } from "./calculator";

describe("findExpression", () => {
  it("finds a calculation inside a sentence", () => {
    expect(findExpression("what is 12 * 3.5 please")).toBe("12 * 3.5");
  });

  it("returns null when there is no calculation", () => {
    expect(findExpression("hello")).toBeNull();
  });
});

describe("calculate", () => {
  it("does the four basic operations", () => {
    expect(calculate("2+3")).toEqual({ ok: true, output: "5" });
    expect(calculate("7-10")).toEqual({ ok: true, output: "-3" });
    expect(calculate("4*2.5")).toEqual({ ok: true, output: "10" });
    expect(calculate("9/4")).toEqual({ ok: true, output: "2.25" });
  });

  it("fails on division by zero", () => {
    expect(calculate("5/0")).toEqual({ ok: false, output: "Division by zero" });
  });

  it("rounds away floating point noise", () => {
    expect(calculate("0.1+0.2")).toEqual({ ok: true, output: "0.3" });
  });

  it("fails when the text is not a calculation", () => {
    expect(calculate("hello")).toEqual({ ok: false, output: "Not a calculation." });
  });
});
