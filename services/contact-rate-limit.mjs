/**
 * Per-IP rate limit for the contact form (LAC-6012).
 *
 * This site has no Redis, so the per-instance in-memory window is the one
 * backend, chosen up front. It resets on deploy and is not shared between
 * lambda instances, so it is best-effort, but it never wrongly blocks a
 * first-time submitter. (townofharmony.org's `try { checkLimit } catch
 * { inMemory }` shape leaves the fallback unreachable; do not copy it.)
 */

export const RATE_LIMIT = { requests: 5, durationSeconds: 60 * 60 };
const WINDOW_MS = RATE_LIMIT.durationSeconds * 1000;

export const TOO_MANY_MESSAGES =
	"You've sent several messages already. Please try again in an hour, or email us directly.";

const recentHits = new Map();
const EVICTION_INTERVAL = 100;
let checkCount = 0;

const evictExpired = (now) => {
	for (const [ip, stamps] of recentHits) {
		const live = stamps.filter((at) => now - at < WINDOW_MS);
		if (live.length === 0) recentHits.delete(ip);
		else recentHits.set(ip, live);
	}
};

export const checkContactFormRateLimit = (ip, now = Date.now()) => {
	if (++checkCount % EVICTION_INTERVAL === 0) evictExpired(now);

	const live = (recentHits.get(ip) ?? []).filter((at) => now - at < WINDOW_MS);
	if (live.length >= RATE_LIMIT.requests) {
		recentHits.set(ip, live);
		return { allowed: false, error: TOO_MANY_MESSAGES };
	}
	live.push(now);
	recentHits.set(ip, live);
	return { allowed: true };
};

export const getClientIp = (req) => {
	const forwarded = req.headers['x-forwarded-for'];
	const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
	if (first) return String(first).split(',')[0].trim();
	return req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
};

/** Test seam: the window is module state. */
export const __resetInMemoryRateLimit = () => {
	recentHits.clear();
	checkCount = 0;
};
