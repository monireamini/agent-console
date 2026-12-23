import { conversations } from "@/lib/conversations/conversation-repository";
import { readOwner } from "@/lib/conversations/owner";

type Context = { params: Promise<{ id: string }> };

function notFound(): Response {
  return Response.json(
    { error: "Conversation not found.", code: "conversation_not_found" },
    { status: 404 },
  );
}

export async function GET(request: Request, { params }: Context): Promise<Response> {
  const { id } = await params;
  const owner = readOwner(request);
  const conversation = owner ? await conversations.get(owner, id) : undefined;
  return conversation ? Response.json({ conversation }) : notFound();
}

export async function DELETE(request: Request, { params }: Context): Promise<Response> {
  const { id } = await params;
  const owner = readOwner(request);
  const deleted = owner !== undefined && (await conversations.delete(owner, id));
  return deleted ? new Response(null, { status: 204 }) : notFound();
}
