// apps/backend/src/services/elasticService.ts
import { esClient, ES_INDEX_EMAILS } from '../config/elasticsearch.js';
import { prisma } from '../config/database.js';
import { logger } from '../config/logger.js';
import { EmailSearchQuery } from '../types/index.js';

export interface ElasticEmailDoc {
  id: string;
  userId: string;
  campaignId: string;
  senderId: string;
  senderEmail: string;
  recipient: string;
  recipientName?: string | null;
  subject: string;
  body: string;
  status: string;
  scheduledAt: string;
  sentAt?: string | null;
  failedAt?: string | null;
  createdAt: string;
}

export class ElasticService {
  /**
   * Index or update an email job in Elasticsearch
   */
  static async indexEmail(doc: ElasticEmailDoc): Promise<void> {
    try {
      await esClient.index({
        index: ES_INDEX_EMAILS,
        id: doc.id,
        document: doc,
      });
    } catch (err) {
      // Elasticsearch failure must not crash or fail DB transaction
      logger.warn({ err, emailId: doc.id }, 'Elasticsearch indexing warning (will be eventually consistent)');
    }
  }

  /**
   * Update email job status in Elasticsearch
   */
  static async updateEmailStatus(
    id: string,
    status: string,
    additionalFields: { sentAt?: Date | null; failedAt?: Date | null; errorMessage?: string | null } = {}
  ): Promise<void> {
    try {
      await esClient.update({
        index: ES_INDEX_EMAILS,
        id,
        doc: {
          status,
          sentAt: additionalFields.sentAt?.toISOString() || null,
          failedAt: additionalFields.failedAt?.toISOString() || null,
        },
      });
    } catch (err) {
      logger.warn({ err, emailId: id }, 'Elasticsearch status update warning');
    }
  }

  /**
   * Full-text search with status filtering, pagination, and database fallback
   */
  static async searchEmails(userId: string, query: EmailSearchQuery) {
    const page = Math.max(Number(query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(query.limit) || 25, 1), 100);
    const offset = (page - 1) * limit;
    const q = (query.q || '').trim();
    const status = query.status && query.status !== 'all' ? query.status : undefined;

    try {
      const mustClauses: unknown[] = [
        { term: { userId } },
      ];

      if (status) {
        mustClauses.push({ term: { status } });
      }

      if (q) {
        mustClauses.push({
          multi_match: {
            query: q,
            fields: ['recipient^3', 'subject^2', 'body', 'recipientName'],
            fuzziness: 'AUTO',
          },
        });
      }

      const result = await esClient.search({
        index: ES_INDEX_EMAILS,
        from: offset,
        size: limit,
        sort: [{ scheduledAt: { order: 'desc' } }],
        query: {
          bool: {
            must: mustClauses as any,
          },
        },
      });

      const totalHits =
        typeof result.hits.total === 'number'
          ? result.hits.total
          : result.hits.total?.value || 0;

      const items = result.hits.hits.map((hit) => hit._source);

      return {
        data: items,
        meta: {
          page,
          limit,
          total: totalHits,
          totalPages: Math.ceil(totalHits / limit),
          source: 'elasticsearch',
        },
      };
    } catch (esError) {
      logger.warn({ esError }, 'Elasticsearch search failed or unreachable. Falling back to PostgreSQL search...');

      // Resilient fallback to PostgreSQL
      const whereClause: Record<string, unknown> = {
        userId,
      };

      if (status) {
        whereClause.status = status;
      }

      if (q) {
        whereClause.OR = [
          { recipient: { contains: q, mode: 'insensitive' } },
          { subject: { contains: q, mode: 'insensitive' } },
          { body: { contains: q, mode: 'insensitive' } },
          { recipientName: { contains: q, mode: 'insensitive' } },
        ];
      }

      const [total, items] = await Promise.all([
        prisma.emailJob.count({ where: whereClause }),
        prisma.emailJob.findMany({
          where: whereClause,
          orderBy: { scheduledAt: 'desc' },
          skip: offset,
          take: limit,
          include: {
            sender: {
              select: { email: true, displayName: true },
            },
          },
        }),
      ]);

      return {
        data: items,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          source: 'postgresql_fallback',
        },
      };
    }
  }
}
