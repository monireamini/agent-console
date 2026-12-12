# Cancellation

The user can stop an answer while it is streaming.

## In the browser

The Stop button calls abort on an AbortController. The signal is passed to fetch, so the request
ends and the store marks the answer as stopped.

## On the server

The abort reaches the route handler as request.signal. The mock agent checks the signal between
steps and tokens, clears its timer and ends early. Cancellation is cooperative: code that never
checks the signal keeps running.

## The trace after a stop

Nothing can still be running in a stopped answer, so running steps and tool calls are marked as
stopped.
