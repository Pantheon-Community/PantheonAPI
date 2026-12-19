import { SiteError } from "@/errors/SiteError";

/** Thrown by in-handler rate limits, which complement the global rate limiting middleware. */
export class TooManyRequestsError extends SiteError {
    protected override statusCode = 429;
}

interface Bucket {
    count: number;
    resetAt: number;
}

export interface RateLimiter {
    /** Throws {@link TooManyRequestsError} if `key` has exceeded the limit in the current window. */
    consume(key: string): void;
}

/** Fixed window, in-memory, per-process limiter. */
export function createRateLimiter(
    limit: number,
    windowMs: number,
    now: () => number = Date.now,
): RateLimiter {
    const buckets = new Map<string, Bucket>();

    return {
        consume(key) {
            const time = now();

            if (buckets.size > 10_000) {
                for (const [k, bucket] of buckets) {
                    if (bucket.resetAt <= time) buckets.delete(k);
                }
            }

            let bucket = buckets.get(key);

            if (bucket === undefined || bucket.resetAt <= time) {
                bucket = { count: 0, resetAt: time + windowMs };
                buckets.set(key, bucket);
            }

            if (bucket.count >= limit) {
                throw new TooManyRequestsError({
                    title: "Too Many Requests",
                    description: `You are doing this too often, try again in ${Math.ceil((bucket.resetAt - time) / 1000)} seconds.`,
                });
            }

            bucket.count++;
        },
    };
}

export const whitelistStartLimiter = createRateLimiter(5, 60_000);

export const whitelistSubmitLimiter = createRateLimiter(3, 60_000);

export const whitelistStatusLimiter = createRateLimiter(30, 60_000);
