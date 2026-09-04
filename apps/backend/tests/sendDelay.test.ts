// apps/backend/tests/sendDelay.test.ts
import { describe, it, expect, vi } from 'vitest';
import { acquireSendDelaySlotAtomic } from '../src/utils/luaScripts.js';
import type { Redis } from 'ioredis';

describe('Minimum Inter-Email Send Delay Tests', () => {
  it('should grant send slot when minDelay has elapsed and reject when too early', async () => {
    let lastSendTimestamp = 0;
    const minDelaySeconds = 2;
    const minDelayMs = minDelaySeconds * 1000;

    const mockRedis = {
      eval: vi.fn(async (_script, _numKeys, _key, _minDelayArg, nowMs) => {
        const nextAllowed = lastSendTimestamp + minDelayMs;
        if (nowMs >= nextAllowed) {
          lastSendTimestamp = nowMs;
          return [1, 0];
        } else {
          return [0, nextAllowed - nowMs];
        }
      }),
    } as unknown as Redis;

    const t0 = 1000000;
    // 1st request at t0 -> Allowed
    const res1 = await acquireSendDelaySlotAtomic(mockRedis, 'sender-1', minDelaySeconds, t0);
    expect(res1.acquired).toBe(true);
    expect(res1.delayMsRequired).toBe(0);

    // 2nd request at t0 + 500ms (too soon, requires 1500ms more) -> Denied
    const res2 = await acquireSendDelaySlotAtomic(mockRedis, 'sender-1', minDelaySeconds, t0 + 500);
    expect(res2.acquired).toBe(false);
    expect(res2.delayMsRequired).toBe(1500);

    // 3rd request at t0 + 2000ms -> Allowed
    const res3 = await acquireSendDelaySlotAtomic(mockRedis, 'sender-1', minDelaySeconds, t0 + 2000);
    expect(res3.acquired).toBe(true);
    expect(res3.delayMsRequired).toBe(0);
  });
});
