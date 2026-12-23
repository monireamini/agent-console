# Running more than one replica

The app is deployed with one replica ([ADR 0020](adr/0020-kubernetes-deployment.md)). This page
shows why, and what would have to change.

## What we saw with two pods

Each pod was reached on its own port with `kubectl port-forward pod/<name>`. A port-forward to the
Service picks one pod only, so it hides these problems.

| Test                                  | Pod A               | Pod B          |
| ------------------------------------- | ------------------- | -------------- |
| Create a conversation on A, list on B | created it          | listed nothing |
| Send one `Idempotency-Key` to A, A, B | ran, then replayed  | ran it again   |
| Send `/busy-once` with one key, A A B | failed, then worked | failed again   |

A user would see chats disappear and come back, and a retry could run the same request twice.

## What lives in memory

| Data                    | With several pods                              |
| ----------------------- | ---------------------------------------------- |
| Conversation history    | breaks: each pod has its own list              |
| Idempotency keys        | breaks: another pod does not know the key      |
| Mock "failed once" list | breaks, but only matters for the mock          |
| Search index            | works: every pod builds it from the same files |

## Options

1. **A shared store (the real fix).** Keep history in a database, and idempotency keys in Redis or
   the same database. The pods then hold no user data, and any pod can answer. Reserving a key must
   be one atomic step (in Redis, `SET key value NX` with an expiry). Today it is safe only because
   one process checks and reserves with no `await` in between. The expiry also frees a key whose pod
   died during a run. The repository and the key store would become asynchronous.
2. **Sticky sessions (a partial fix).** The load balancer sends one user to the same pod. No code
   changes, but a restart or a new deployment still loses that pod's data, and load can be uneven.
3. **Stay at one replica.** The simplest choice, and enough for this project. The cost is a short
   downtime on every update.

We chose option 3. Nothing from options 1 and 2 is built.
