// Next.js calls register() once, when the server starts and before it handles requests.
export async function register(): Promise<void> {
  // Keep the import inside this block: the Edge build then leaves the Node-only code out.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkSettings } = await import("./instrumentation-node");
    checkSettings();
  }
}
