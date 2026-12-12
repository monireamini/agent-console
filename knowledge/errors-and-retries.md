# Errors and retries

A failed request should be clear to the user and safe to send again.

## Who decides retryable

The server says whether an error may be retried, because it knows the cause. A missing value
means no.

## Automatic retry

The client retries at most two times, with exponential backoff and full jitter. It only does this
when nothing but the start event has arrived. After the user has seen output, only the Retry
button sends the request again.

## Idempotency key

A retry sends the same Idempotency-Key. The server runs a new key, replays a finished result,
answers 409 while the first request is still running and 422 when the key is reused for a
different prompt.

## Request id

Every chat response has a new request id. It is shown with an error, so a log line can be found.
