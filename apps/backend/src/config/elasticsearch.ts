// apps/backend/src/config/elasticsearch.ts
import { Client } from '@elastic/elasticsearch';
import { env } from './env.js';
import { logger } from './logger.js';

export const ES_INDEX_EMAILS = 'emails';

export const esClient = new Client({
  node: env.ELASTICSEARCH_URL,
  auth:
    env.ELASTICSEARCH_USERNAME && env.ELASTICSEARCH_PASSWORD
      ? {
          username: env.ELASTICSEARCH_USERNAME,
          password: env.ELASTICSEARCH_PASSWORD,
        }
      : undefined,
  maxRetries: 3,
  requestTimeout: 5000,
});

export const initElasticsearchIndex = async (): Promise<boolean> => {
  try {
    const exists = await esClient.indices.exists({ index: ES_INDEX_EMAILS });
    if (!exists) {
      logger.info({ index: ES_INDEX_EMAILS }, 'Creating Elasticsearch emails index...');
      await esClient.indices.create({
        index: ES_INDEX_EMAILS,
        body: {
          settings: {
            number_of_shards: 1,
            number_of_replicas: 0,
            analysis: {
              analyzer: {
                email_analyzer: {
                  type: 'custom',
                  tokenizer: 'uax_url_email',
                  filter: ['lowercase'],
                },
              },
            },
          },
          mappings: {
            properties: {
              id: { type: 'keyword' },
              userId: { type: 'keyword' },
              campaignId: { type: 'keyword' },
              senderId: { type: 'keyword' },
              senderEmail: { type: 'keyword' },
              recipient: {
                type: 'text',
                analyzer: 'email_analyzer',
                fields: {
                  keyword: { type: 'keyword' },
                },
              },
              recipientName: { type: 'text' },
              subject: {
                type: 'text',
                fields: {
                  keyword: { type: 'keyword', ignore_above: 256 },
                },
              },
              body: { type: 'text' },
              status: { type: 'keyword' },
              scheduledAt: { type: 'date' },
              sentAt: { type: 'date' },
              failedAt: { type: 'date' },
              createdAt: { type: 'date' },
            },
          },
        },
      });
      logger.info({ index: ES_INDEX_EMAILS }, 'Elasticsearch emails index created successfully');
    }
    return true;
  } catch (err) {
    logger.warn({ err }, 'Elasticsearch index initialization warning (Elasticsearch may be starting or offline)');
    return false;
  }
};

export const checkElasticsearchHealth = async (): Promise<boolean> => {
  try {
    const ping = await esClient.ping();
    return ping;
  } catch (err) {
    return false;
  }
};
