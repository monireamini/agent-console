// Kept apart from the fetch functions, so a test that mocks those still has real keys.
export const conversationKeys = {
  all: ["conversations"] as const,
  // Starts with "conversations", so invalidating `all` covers it too.
  detail: (id: string) => ["conversations", id] as const,
};
