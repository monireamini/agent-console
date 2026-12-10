import { conversations } from "@/lib/conversations/conversation-repository";

// The list changes at run time, so never build it ahead.
export const dynamic = "force-dynamic";

export function GET(): Response {
  return Response.json({ conversations: conversations.list() });
}

export function POST(): Response {
  return Response.json({ conversation: conversations.create() }, { status: 201 });
}
