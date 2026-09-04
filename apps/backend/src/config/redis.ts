// apps/backend/src/config/redis.ts
import { Redis, RedisOptions } from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

export const getRedisOptions = (): RedisOptions => {
  const isUpstash = env.REDIS_HOST.includes('upstash.io');
  const useTls = env.REDIS_TLS || isUpstash;

  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD || undefined,
    tls: useTls ? { rejectUnauthorized: false } : undefined,
    maxRetriesPerRequest: null, // Critical requirement for BullMQ
    enableReadyCheck: false,
    retryStrategy(times) {
      const delay = Math.min(times * 200, 2000);
      logger.warn({ times, delay }, 'Reconnecting to Redis...');
      return delay;
    },
  };
};

// Singleton Redis connection for general commands (Rate limiting, locks, etc.)
export const redisClient = new Redis(getRedisOptions());

redisClient.on('connect', () => {
  logger.info({ host: env.REDIS_HOST, port: env.REDIS_PORT }, 'Redis client connected');
});

redisClient.on('error', (err) => {
  logger.error({ err }, 'Redis connection error');
});

export const checkRedisHealth = async (): Promise<boolean> => {
  try {
    const pong = await redisClient.ping();
    return pong === 'PONG';
  } catch (err) {
    logger.error({ err }, 'Redis health check failed');
    return false;
  }
};
