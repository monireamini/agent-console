/**
 * @jest-environment node
 */
import { OWNER_COOKIE, ownerCookie, readOwner } from "./owner";

const ID = "11111111-1111-4111-8111-111111111111";

const withHeaders = (headers: Record<string, string>) =>
  new Request("http://localhost/", { headers });

describe("the owner cookie", () => {
  it("is read among other cookies", () => {
    const request = withHeaders({ Cookie: `theme=dark; ${OWNER_COOKIE}=${ID}` });

    expect(readOwner(request)).toBe(ID);
  });

  it("is ignored when missing or not in our format", () => {
    expect(readOwner(withHeaders({}))).toBeUndefined();
    expect(readOwner(withHeaders({ Cookie: `${OWNER_COOKIE}=admin` }))).toBeUndefined();
  });

  it("cannot be read by scripts", () => {
    const cookie = ownerCookie(ID, withHeaders({}));

    expect(cookie).toContain("HttpOnly");
    expect(cookie).not.toContain("Secure");
  });

  it("is Secure behind HTTPS", () => {
    expect(ownerCookie(ID, withHeaders({ "X-Forwarded-Proto": "https" }))).toContain("; Secure");
  });
});
