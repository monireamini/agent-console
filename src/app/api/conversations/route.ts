import { conversations } from "@/lib/conversations/conversation-repository";
import { ownerCookie, readOwner } from "@/lib/conversations/owner";

// The list changes at run time, so never build it ahead.
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const owner = readOwner(request);
  return Response.json({ conversations: owner ? await conversations.list(owner) : [] });
}

// The first chat of a browser gives it its id.
export async function POST(request: Request): Promise<Response> {
  const owner = readOwner(request) ?? crypto.randomUUID();
  return Response.json(
    { conversation: await conversations.create(owner) },
    { status: 201, headers: { "Set-Cookie": ownerCookie(owner, request) } },
  );
}
