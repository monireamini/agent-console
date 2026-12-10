import { conversations } from "@/lib/conversations/conversation-repository";

type Context = { params: Promise<{ id: string }> };

function notFound(): Response {
  return Response.json(
    { error: "Conversation not found.", code: "conversation_not_found" },
    { status: 404 },
  );
}

export async function GET(_request: Request, { params }: Context): Promise<Response> {
  const { id } = await params;
  const conversation = conversations.get(id);
  return conversation ? Response.json({ conversation }) : notFound();
}

export async function DELETE(_request: Request, { params }: Context): Promise<Response> {
  const { id } = await params;
  return conversations.delete(id) ? new Response(null, { status: 204 }) : notFound();
}
