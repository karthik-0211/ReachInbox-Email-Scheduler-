// apps/backend/src/controllers/healthController.ts
import { Request, Response } from 'express';
import { checkDatabaseHealth } from '../config/database.js';
import { checkRedisHealth } from '../config/redis.js';
import { checkElasticsearchHealth } from '../config/elasticsearch.js';

export class HealthController {
  /**
   * GET /health
   */
  static async check(req: Request, res: Response) {
    const [dbOk, redisOk, esOk] = await Promise.all([
      checkDatabaseHealth(),
      checkRedisHealth(),
      checkElasticsearchHealth(),
    ]);

    const isHealthy = dbOk && redisOk; // Elasticsearch is non-blocking for basic health

    const healthStatus = {
      status: isHealthy ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      services: {
        api: 'up',
        postgresql: dbOk ? 'connected' : 'disconnected',
        redis: redisOk ? 'connected' : 'disconnected',
        elasticsearch: esOk ? 'connected' : 'disconnected',
      },
    };

    res.status(isHealthy ? 200 : 503).json({
      success: isHealthy,
      data: healthStatus,
    });
  }
}
