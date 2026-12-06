// Safe retries with exponential backoff + jitter. Only for idempotent calls
// (our vote and profile endpoints are: repeating them changes nothing).
const RETRY_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  { attempts = 5, base = 600, onRetry }: { attempts?: number; base?: number; onRetry?: (n: number) => void } = {},
): Promise<Response> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12_000);
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      clearTimeout(timer);
      if (!RETRY_STATUS.has(res.status) || i === attempts - 1) return res;
      const after = Number(res.headers.get("retry-after"));
      last = res;
      onRetry?.(i + 1);
      await sleep(Math.min(8000, after > 0 ? after * 1000 : base * 2 ** i) + Math.random() * 300);
    } catch (e) {
      last = e;
      if (i === attempts - 1) break;
      onRetry?.(i + 1);
      await sleep(Math.min(8000, base * 2 ** i) + Math.random() * 300);
    }
  }
  if (last instanceof Response) return last;
  throw new Error("connection lost. your pick is saved here, try again.");
}

export async function readError(res: Response) {
  try {
    const j = await res.json();
    return (j?.error?.message as string) ?? "something went wrong. try again.";
  } catch {
    return "something went wrong. try again.";
  }
}
