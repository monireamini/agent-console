import { formatUtcTime } from "./render-time";

describe("formatUtcTime", () => {
  it("formats a date as a UTC clock time", () => {
    expect(formatUtcTime(new Date("2026-12-05T20:21:09.123Z"))).toBe("20:21:09 UTC");
  });

  it("pads single digits with a zero", () => {
    expect(formatUtcTime(new Date("2026-01-02T03:04:05Z"))).toBe("03:04:05 UTC");
  });
});
