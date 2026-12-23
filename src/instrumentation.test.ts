/**
 * @jest-environment node
 */
import { register } from "./instrumentation";

describe("register", () => {
  const env = { ...process.env };
  let exit: jest.SpyInstance;
  let log: jest.SpyInstance;

  beforeEach(() => {
    exit = jest.spyOn(process, "exit").mockImplementation((() => undefined) as never);
    log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    process.env.NEXT_RUNTIME = "nodejs";
  });

  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  it("stops the server for an unknown provider", async () => {
    process.env.AGENT_PROVIDER = "nope";
    await register();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('"nope"'));
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("lets a known provider start", async () => {
    process.env.AGENT_PROVIDER = "mock";
    await register();
    expect(exit).not.toHaveBeenCalled();
  });

  it("does nothing outside the Node runtime", async () => {
    process.env.NEXT_RUNTIME = "edge";
    process.env.AGENT_PROVIDER = "nope";
    await register();
    expect(exit).not.toHaveBeenCalled();
  });
});
