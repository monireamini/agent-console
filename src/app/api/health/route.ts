// A "route handler": a plain HTTP endpoint inside the Next.js app.
// File path = URL, so this answers GET /api/health.
// Docker and Kubernetes will use it later to ask "is the app alive?".
export function GET() {
  return Response.json({ status: "ok" });
}

// Never cache a health check: it must reflect the app's state right now.
export const dynamic = "force-dynamic";
