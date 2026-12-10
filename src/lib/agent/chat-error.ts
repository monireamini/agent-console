// A failed request that knows whether trying again makes sense (ADR 0011).
// It lives in its own file, so tests that mock the chat client keep the real class.
export class ChatRequestError extends Error {
  readonly retryable: boolean;

  constructor(message: string, retryable: boolean) {
    super(message);
    this.name = "ChatRequestError";
    this.retryable = retryable;
  }
}
