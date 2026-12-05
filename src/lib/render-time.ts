// Formats a date as a UTC clock time, e.g. "20:21:09 UTC".
// UTC keeps the text identical on the build machine, the server and the browser.
export function formatUtcTime(date: Date): string {
  return `${date.toISOString().slice(11, 19)} UTC`;
}

// The current time, formatted. Pages call this while they render, so the value shows
// WHEN the render happened: at build time, in the background, or on every request.
export function renderTime(): string {
  return formatUtcTime(new Date());
}
