import { conversations } from "@/lib/conversations/conversation-repository";
import { ownerCookie, readOwner } from "@/lib/conversations/owner";

// The list changes at run time, so never build it ahead.
export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  const owner = readOwner(request);
  return Response.json({ conversations: owner ? conversations.list(owner) : [] });
}

// The first chat of a browser gives it its id.
export function POST(request: Request): Response {
  const owner = readOwner(request) ?? crypto.randomUUID();
  return Response.json(
    { conversation: conversations.create(owner) },
    { status: 201, headers: { "Set-Cookie": ownerCookie(owner, request) } },
  );
}
