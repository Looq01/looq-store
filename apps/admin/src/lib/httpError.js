/**
 * What a person reads when a request fails and the server sent no sentence of its own (a proxy error page,
 * an empty body, a crash). The status code goes to the console, never on screen.
 */
export function httpMessage(status) {
  if (status === 401) return "Please sign in again.";
  if (status === 403) return "You don't have access to this.";
  if (status === 404) return "We couldn't find that. Refresh the page and try again.";
  if (status === 409) return "This was changed somewhere else. Refresh the page and try again.";
  if (status === 413) return "That file is too large. Try a smaller one.";
  if (status === 429) return "Too many requests, wait a bit.";
  if (status >= 500) return "Something went wrong on our side. Please wait a minute and try again.";
  return "That didn't work. Please try again.";
}

/** Diagnostics only. The query string is left off: it can carry what someone searched for. */
export function logFailure(method, path, status, code) {
  console.warn(`[api] ${method} ${path.split("?")[0]} failed with ${status}${code ? ` (${code})` : ""}`);
}
