// An anonymous id in a cookie keeps the chats of one browser apart from another's.
// It is not a login: whoever has the cookie sees the chats (ADR 0012).
export const OWNER_COOKIE = "agent_console_owner";

const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// Only ids in our own format count.
export function toOwner(value: string | undefined): string | undefined {
  return value && ID.test(value) ? value : undefined;
}

export function readOwner(request: Request): string | undefined {
  const prefix = `${OWNER_COOKIE}=`;
  const pairs = (request.headers.get("cookie") ?? "").split(";").map((pair) => pair.trim());
  return toOwner(pairs.find((pair) => pair.startsWith(prefix))?.slice(prefix.length));
}

// HttpOnly: scripts cannot read it. Secure only behind HTTPS, so local http still works.
export function ownerCookie(owner: string, request: Request): string {
  const secure = request.headers.get("x-forwarded-proto") === "https" ? "; Secure" : "";
  return `${OWNER_COOKIE}=${owner}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}${secure}`;
}
