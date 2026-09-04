// apps/backend/tests/rateLimiter.test.ts
import { describe, it, expect, vi } from 'vitest';
import { checkRateLimitAtomic } from '../src/utils/luaScripts.js';
import type { Redis } from 'ioredis';

describe('Distributed Rate Limiter Tests', () => {
  it('should allow increments up to the hourly limit and reject when limit is exceeded', async () => {
    let mockCounter = 0;
    const limit = 3;

    // Simulate Redis eval with atomic logic
    const mockRedis = {
      eval: vi.fn(async (_script, _numKeys, _key, lim, _ttl) => {
        if (mockCounter < lim) {
          mockCounter++;
          return [1, mockCounter];
        } else {
          return [0, 3600000]; // 1 hour remaining
        }
      }),
    } as unknown as Redis;

    // Send 1st
    const res1 = await checkRateLimitAtomic(mockRedis, 'sender-1', '2026-09-04T13', limit);
    expect(res1.allowed).toBe(true);
    expect(res1.currentCount).toBe(1);

    // Send 2nd
    const res2 = await checkRateLimitAtomic(mockRedis, 'sender-1', '2026-09-04T13', limit);
    expect(res2.allowed).toBe(true);
    expect(res2.currentCount).toBe(2);

    // Send 3rd (reaches limit)
    const res3 = await checkRateLimitAtomic(mockRedis, 'sender-1', '2026-09-04T13', limit);
    expect(res3.allowed).toBe(true);
    expect(res3.currentCount).toBe(3);

    // Send 4th (exceeds limit -> denied and returns retry TTL)
    const res4 = await checkRateLimitAtomic(mockRedis, 'sender-1', '2026-09-04T13', limit);
    expect(res4.allowed).toBe(false);
    expect(res4.retryAfterMs).toBe(3600000);
  });
});
