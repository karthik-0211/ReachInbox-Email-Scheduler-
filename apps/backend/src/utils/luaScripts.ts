// apps/backend/src/config/utils/luaScripts.ts
import { Redis } from 'ioredis';

/**
 * Atomic Hourly Rate Limiter Lua Script
 * 
 * KEYS[1]: rate-limit:${senderId}:${hourWindow} (e.g. rate-limit:sender-123:2026-09-04T13)
 * ARGV[1]: hourlyLimit (e.g. 200)
 * ARGV[2]: ttlSeconds (e.g. 7200)
 * 
 * Returns:
 * [1, currentCount] -> Allowed, job can proceed
 * [0, pttlMillis]   -> Denied, limit exceeded. Returns remaining milliseconds in current window.
 */
export const RATE_LIMIT_LUA = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])

local current = tonumber(redis.call('get', key) or "0")

if current < limit then
    local next_val = redis.call('incr', key)
    if next_val == 1 then
        redis.call('expire', key, ttl)
    end
    return {1, next_val}
else
    local pttl = redis.call('pttl', key)
    if pttl < 0 then
        -- Default to 1 hour if TTL wasn't set
        pttl = 3600000
    end
    return {0, pttl}
end
`;

/**
 * Atomic Per-Sender Minimum Delay Lua Script
 * 
 * KEYS[1]: email:last-send:${senderId}
 * ARGV[1]: minDelayMs (e.g. 2000)
 * ARGV[2]: nowMs (current epoch millis)
 * 
 * Returns:
 * [1, 0]             -> Slot acquired, timestamp updated to nowMs
 * [0, delayRequired] -> Too early. Returns milliseconds remaining until next allowed send.
 */
export const SEND_DELAY_LUA = `
local key = KEYS[1]
local minDelayMs = tonumber(ARGV[1])
local nowMs = tonumber(ARGV[2])

local lastSend = tonumber(redis.call('get', key) or "0")
local nextAllowed = lastSend + minDelayMs

if nowMs >= nextAllowed then
    redis.call('set', key, nowMs)
    -- Keep last-send key around for 2 hours
    redis.call('expire', key, 7200)
    return {1, 0}
else
    local delayRequired = nextAllowed - nowMs
    return {0, delayRequired}
end
`;

export interface RateLimitCheckResult {
  allowed: boolean;
  currentCount?: number;
  retryAfterMs?: number;
}

export interface SendDelayCheckResult {
  acquired: boolean;
  delayMsRequired: number;
}

export const checkRateLimitAtomic = async (
  redis: Redis,
  senderId: string,
  hourWindow: string,
  limit: number,
  ttlSeconds = 7200
): Promise<RateLimitCheckResult> => {
  const key = `rate-limit:${senderId}:${hourWindow}`;
  const res = (await redis.eval(RATE_LIMIT_LUA, 1, key, limit, ttlSeconds)) as [number, number];

  const allowed = res[0] === 1;
  if (allowed) {
    return { allowed: true, currentCount: res[1] };
  } else {
    return { allowed: false, retryAfterMs: res[1] };
  }
};

export const acquireSendDelaySlotAtomic = async (
  redis: Redis,
  senderId: string,
  minDelaySeconds: number,
  nowMs = Date.now()
): Promise<SendDelayCheckResult> => {
  const key = `email:last-send:${senderId}`;
  const minDelayMs = minDelaySeconds * 1000;
  const res = (await redis.eval(SEND_DELAY_LUA, 1, key, minDelayMs, nowMs)) as [number, number];

  const acquired = res[0] === 1;
  return {
    acquired,
    delayMsRequired: res[1],
  };
};
