export const USER_AGENT = 'mibandMap/1.0 (personal navigation app)';

/** fetch with a deadline; a dead mobile connection must not hang navigation. */
export async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 12000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, {
      ...init,
      headers: { 'User-Agent': USER_AGENT, ...(init.headers as Record<string, string>) },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/** The free public servers allow one request per second. */
export function rateLimiter(intervalMs = 1100) {
  let free = 0;
  return async () => {
    const now = Date.now();
    const wait = Math.max(0, free - now);
    free = now + wait + intervalMs;
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
  };
}
