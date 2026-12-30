/**
 * Calls to looq-store-api through the `API` service binding. The shop is chosen by the API from the Host header, so every call is
 * made on the shop's OWN host. Never throws: a failure or a timeout comes back as { status: 0 } and the caller serves the plain shell.
 */
export function apiClient(env, request, host, budgetMs) {
  const ip = request.headers.get("cf-connecting-ip"); // the API rate-limits per visitor: without this every shop would share one bucket
  const deadline = Date.now() + budgetMs; // for the whole page: several calls in a row never add up to several timeouts
  return async function get(path, timeoutMs = 2500) {
    const fail = { status: 0, data: null, code: "", headers: new Headers() };
    const wait = Math.min(timeoutMs, deadline - Date.now());
    if (!env.API || wait <= 0) return fail;
    const abort = new AbortController();
    let timer;
    const call = (async () => {
      const headers = { host, accept: "application/json" };
      if (ip) headers["cf-connecting-ip"] = ip;
      const res = await env.API.fetch(new Request(`https://${host}${path}`, { headers, signal: abort.signal }));
      const data = await res.json();
      return { status: res.status, data, code: data?.error?.code || "", headers: res.headers };
    })().catch(() => fail);
    const timeout = new Promise((done) => {
      timer = setTimeout(() => { abort.abort(); done(fail); }, wait);
    });
    try { return await Promise.race([call, timeout]); } finally { clearTimeout(timer); }
  };
}

export const ok = (r) => r.status === 200 && !!r.data && typeof r.data === "object";
