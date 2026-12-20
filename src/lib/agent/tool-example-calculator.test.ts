/**
 * @jest-environment node
 */
import { buildExampleMessages } from "./tool-protocol";
import { runTool } from "./tool-runner";

describe("the calculator result for the model", () => {
  it("shows the expression with its result", async () => {
    const run = await runTool({ name: "calculator", args: { expression: "12 * 7" } }, undefined, 0);

    expect(run.forModel).toBe("The calculator says: 12 * 7 = 84");
  });

  it("has the same shape in the prompt example as in a real result", async () => {
    const real = await runTool({ name: "calculator", args: { expression: "8*9" } }, undefined, 0);
    const example = buildExampleMessages().find((message) =>
      message.content.startsWith("The calculator says:"),
    );

    expect(example?.content).toBe(real.forModel);
  });
});
