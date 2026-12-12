import { ConnectionOptions } from 'bullmq';
import { config } from '../config';

export const TICKETS_QUEUE = 'tickets';

export function redisConnection(): ConnectionOptions {
  const url = new URL(config.redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    maxRetriesPerRequest: null,
  };
}
