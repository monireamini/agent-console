/**
 * @jest-environment node
 */
import { dynamic, GET } from "./route";

describe("GET /api/health", () => {
  it("responds with 200 and status ok as JSON", async () => {
    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    await expect(response.json()).resolves.toEqual({ status: "ok" });
  });

  it("is never cached", () => {
    expect(dynamic).toBe("force-dynamic");
  });
});
