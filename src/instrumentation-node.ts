// Startup checks that need Node.js. Only instrumentation.ts imports this file.
import { selectProvider } from "./lib/agent/select-provider";

export function checkSettings(): void {
  try {
    selectProvider(process.env.AGENT_PROVIDER);
  } catch (error) {
    // Exit ourselves: a server that stays up would look healthy while every chat fails.
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
