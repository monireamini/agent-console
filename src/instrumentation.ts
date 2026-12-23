// Next.js calls register() once, when the server starts and before it handles requests.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { selectProvider } = await import("./lib/agent/select-provider");
  try {
    selectProvider(process.env.AGENT_PROVIDER);
  } catch (error) {
    // Exit ourselves: a server that stays up would look healthy while every chat fails.
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
