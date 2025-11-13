// Simple in-memory rate limiter
// For production, consider using Redis

interface RateLimitEntry {
	count: number;
	resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

// Cleanup old entries every 5 minutes
setInterval(
	() => {
		const now = Date.now();
		for (const [key, entry] of rateLimitStore.entries()) {
			if (entry.resetAt < now) {
				rateLimitStore.delete(key);
			}
		}
	},
	5 * 60 * 1000
);

export interface RateLimitConfig {
	maxRequests: number;
	windowMs: number;
}

export function checkRateLimit(
	identifier: string,
	config: RateLimitConfig
): { allowed: boolean; retryAfter?: number } {
	const now = Date.now();
	const key = identifier;
	const entry = rateLimitStore.get(key);

	if (!entry || entry.resetAt < now) {
		// Create new entry
		rateLimitStore.set(key, {
			count: 1,
			resetAt: now + config.windowMs
		});
		return { allowed: true };
	}

	if (entry.count < config.maxRequests) {
		entry.count++;
		return { allowed: true };
	}

	// Rate limit exceeded
	const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
	return { allowed: false, retryAfter };
}

// Predefined rate limit configurations
export const RateLimits = {
	auth: { maxRequests: 5, windowMs: 60 * 1000 }, // 5 requests per minute
	signup: { maxRequests: 3, windowMs: 60 * 60 * 1000 }, // 3 requests per hour
	api: { maxRequests: 100, windowMs: 60 * 1000 } // 100 requests per minute
};
