# Token streaming

The chat answer arrives piece by piece, so the user can read it while it is written.

## NDJSON over fetch

The chat endpoint answers with NDJSON: one JSON event per line. The browser reads the response
body with fetch and a stream reader. NDJSON was chosen over SSE because one POST with a JSON body
can return the stream.

## Chunks are not lines

A network chunk can end in the middle of a line or even in the middle of a character. The reader
decodes with a streaming TextDecoder, keeps the unfinished line in a buffer and parses only
complete lines.

## Runtime validation

TypeScript types disappear at runtime, so every event is checked when it arrives. An unknown
event type is skipped. A known type with a wrong shape is a protocol error.

## Finished or dropped

A finished stream ends with a done event or an error event. A stream that closes without one of
them was cut off, and the client treats it as a failure.
