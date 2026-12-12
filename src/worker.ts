import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { Worker } from "bullmq";
import { AppModule } from "./app.module";
import { DbService } from "./db/db.service";
import { generateTicket } from "./tickets/ticket.generator";
import { redisConnection, TICKETS_QUEUE } from "./tickets/queue.config";

/**
 * The worker. This runs as its own process, separate from the API.
 *
 * `npm run dev` starts both: the API on one process, this on another. You
 * will see its output in magenta.
 *
 * Anything added to the queue shows up here. Below is a working example job
 * so you can see the shape of it. Add your own handler next to it.
 */
async function bootstrap() {
  // Gives the worker the same DbService the API uses.
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ["error", "warn"],
  });
  const db = app.get(DbService);

  const worker = new Worker(
    TICKETS_QUEUE,
    async (job) => {
      console.log(`[worker] picked up job "${job.name}"`, job.data);

      // ---- Example, so you can see how this works -------------------------
      // Added from anywhere with: await this.tickets.add('example', { hello: 'world' })
      if (job.name === "example") {
        const rows = await db.query(
          "SELECT COUNT(*)::int AS count FROM events",
        );
        console.log(`[worker] example job ran. events in db: ${rows[0].count}`);
        return;
      }
      // ---------------------------------------------------------------------

      if (job.name === "generate-ticket") {
        const { bookingId } = job.data as { bookingId: number };

        const rows = await db.query(
          "SELECT id, name, status FROM bookings WHERE id = $1",
          [bookingId],
        );
        const booking = rows[0];
        if (!booking) {
          // Nothing to do (for example the event was deleted). Retrying
          // would never help, so finish the job instead of failing it.
          console.warn(`[worker] booking ${bookingId} not found, skipping`);
          return;
        }
        // The job may run twice (retry, or restart mid-job). If the ticket
        // is already done there is nothing left to do.
        if (booking.status === "confirmed") return;

        const ticketCode = generateTicket(booking.id, booking.name);

        // "AND status = 'pending'" keeps this safe if two runs overlap.
        await db.query(
          `UPDATE bookings
              SET status = 'confirmed', ticket_code = $1
            WHERE id = $2 AND status = 'pending'`,
          [ticketCode, booking.id],
        );
        return;
      }

      throw new Error(`[worker] no handler for job "${job.name}"`);
    },
    {
      connection: redisConnection(),
      concurrency: 1,
    },
  );

  worker.on("completed", (job) => {
    console.log(`[worker] finished job ${job.id} ("${job.name}")`);
  });

  worker.on("failed", (job, error) => {
    console.error(`[worker] job ${job?.id} failed: ${error.message}`);
  });

  console.log(`[worker] waiting for jobs on the "${TICKETS_QUEUE}" queue`);

  const shutdown = async () => {
    console.log("[worker] shutting down");
    await worker.close();
    await app.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

bootstrap();
