import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { JobsOptions, Queue } from "bullmq";
import { redisConnection, TICKETS_QUEUE } from "./queue.config";

/**
 * A queue, already connected to Redis for you.
 *
 * Adding something to the queue looks like this:
 *
 *   await this.tickets.add('some-job-name', { anything: 'you like' });
 *
 * That call returns in a millisecond or two. It only writes the job into
 * Redis. Whatever you put in the second argument is handed to the worker in
 * `src/worker.ts`, which runs as its own separate process.
 *
 * There is a working example of the full round trip in `src/worker.ts`.
 */
@Injectable()
export class TicketsQueue implements OnModuleDestroy {
  private readonly queue = new Queue(TICKETS_QUEUE, {
    connection: redisConnection(),
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    },
  });

  async add(jobName: string, data: Record<string, any>, options?: JobsOptions) {
    return this.queue.add(jobName, data, options);
  }

  async onModuleDestroy() {
    await this.queue.close();
  }
}
