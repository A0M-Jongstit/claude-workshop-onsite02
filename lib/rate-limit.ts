import 'server-only';

// Best-effort, per-instance rate limiting. On serverless each instance keeps
// its own counter, so this slows down a casual attacker rather than stopping a
// determined one. It exists because reservation lookup takes a phone number:
// without it, the endpoint is a tool for discovering which numbers hold a
// reservation. A shared store (Redis) is the upgrade path if that ever matters.

const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 10;

const attempts = new Map<string, number[]>();

export function isRateLimited(key: string, now = Date.now()): boolean {
  const recent = (attempts.get(key) ?? []).filter((at) => now - at < WINDOW_MS);
  recent.push(now);
  attempts.set(key, recent);

  // Keep the map from growing without bound on a long-lived instance.
  if (attempts.size > 5000) {
    for (const [k, times] of attempts) {
      if (times.every((at) => now - at >= WINDOW_MS)) attempts.delete(k);
    }
  }

  return recent.length > MAX_ATTEMPTS;
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || 'unknown';
}
