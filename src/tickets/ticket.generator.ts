import { createHash } from 'crypto';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';

/**
 * ===========================================================================
 *  DO NOT MODIFY THIS FILE.
 * ===========================================================================
 *
 * Pretend this is a real ticket renderer: it builds a PDF with a QR code on
 * it and uploads the result to cloud storage. In real life that work is slow
 * and there is nothing we can do to make it fast.
 *
 * Here it is faked with a loop that keeps the processor busy for about three
 * seconds, then writes a file. It takes the same three seconds on every
 * machine, so your results will match ours.
 *
 * Your job is to work around this, not to speed it up or replace it. If this
 * file is changed, the submission does not count.
 */

const TICKET_RENDER_MS = 3000;
const TICKETS_DIR = join(process.cwd(), 'tickets');

export function generateTicket(bookingId: number, name: string): string {
  const startedAt = Date.now();
  let seed = `${bookingId}:${name}`;

  // Busy work. Stands in for rendering a PDF.
  while (Date.now() - startedAt < TICKET_RENDER_MS) {
    for (let i = 0; i < 5_000; i++) {
      seed = createHash('sha256').update(seed).digest('hex');
    }
  }

  const ticketCode = seed.slice(0, 16).toUpperCase();

  // Stands in for uploading the finished file.
  if (!existsSync(TICKETS_DIR)) {
    mkdirSync(TICKETS_DIR, { recursive: true });
  }
  writeFileSync(
    join(TICKETS_DIR, `booking-${bookingId}.txt`),
    `Ticket for ${name}\nBooking: ${bookingId}\nCode: ${ticketCode}\n`,
  );

  return ticketCode;
}
