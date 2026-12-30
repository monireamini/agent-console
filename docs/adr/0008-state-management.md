# 0008. State management: a Zustand store for the chat

- Status: Accepted. The singleton section is outdated, see the Updates at the end
- Date: 2026-12-07

## Context

The chat has state that several components need: the list of messages, whether an answer is
streaming, and the actions `send` and `stop`. The message list and the composer read it today. The
trace column (Phase 3) and chat history (Phase 5) will read it too. The options were React state in
one component, `useReducer` with Context, Zustand and Redux Toolkit.

## Decision

- The chat lives in a Zustand store. `createChatStore(deps)` is a factory that takes `streamChat`
  and `createId` as arguments, so tests can inject fakes. `useChatStore` is one instance made with
  the real dependencies.
- Components read small slices with selectors, for example `useChatStore((s) => s.messages)`, so a
  component re-renders only when its slice changes.
- `isStreaming` is not stored. `selectIsStreaming` derives it from the last message, so there is one
  source of truth and no flag that can fall out of sync.
- The `AbortController` stays outside the state. It is not serializable and no component renders it.
- Text typed in the composer stays in React state (`useState`). Only that one component needs it.
- Server data, such as chat history in Phase 5, will go to TanStack Query, not into this store.

## Why a module-level singleton is safe here

(Outdated: every chat now has its own store.)

A module-level store on the server is shared by every request, so a write there could leak one
user's data to another. This is safe today because the server never writes to the store: `send` and
`stop` run only in the browser, from event handlers. The server renders `ChatScreen` with the empty
initial state. Revisit this if we ever hydrate state on the server. Then we create one store per
request and pass it down with a Context provider.

## Why not the others

- React state in one component: the state would have to move up and travel down through props, and
  the streaming logic could only be tested through the DOM.
- `useReducer` with Context: every consumer re-renders when the context value changes, unless the
  context is split by hand. Zustand selectors give us this for free.
- Redux Toolkit: a good tool, but it adds slices, a provider and more setup than one store needs.

## Consequences

- The store logic is tested in Node, with no DOM (`chat-store.test.ts`).
- Component tests share the singleton, so each test must reset it with
  `useChatStore.setState({ messages: [] })`.
- The store holds one conversation. Several chats at the same time need a store per chat, or a map
  of messages by chat id.

## Update (Phase 5)

The case in "Why a module-level singleton is safe here" came true: a conversation page now hydrates
state on the server. Each opened conversation gets its own store from `createChatStore(deps, saved)`,
passed down with `ChatStoreContext`. The saved history is part of the store's initial state,
because the server render uses that state. The home page keeps the shared `useChatStore`, a scratch
chat that is never saved. Server data goes to TanStack Query, as planned
([ADR 0012](0012-conversation-history.md)).

## Update 2026-12-30

The home page no longer uses the shared `useChatStore` either: each new chat creates its own store.
`useChatStore` is now only the default value of `ChatStoreContext`, which the component tests use.
