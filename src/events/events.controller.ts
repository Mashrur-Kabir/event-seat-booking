import { Body, Controller, Param, Post } from '@nestjs/common';
import { DbService } from '../db/db.service';
import { TicketsQueue } from '../tickets/tickets.queue';

type BookRequest = {
  name: string;
  email: string;
};

@Controller('events')
export class EventsController {
  constructor(
    private readonly db: DbService,
    private readonly tickets: TicketsQueue,
  ) {}

  /**
   * ==========================================================================
   *  THIS IS THE TASK. Build this endpoint.
   * ==========================================================================
   *
   *   POST /events/:id/book
   *   Body: { "name": "Rafi Ahmed", "email": "rafi@example.com" }
   *
   * What it has to do:
   *
   *   1. Never let more people book than the event has seats. Event 1 has 5
   *      seats, so exactly 5 people get in, however many people try at the
   *      same moment.
   *
   *   2. Reject a second booking from an email that already booked this event.
   *
   *   3. Answer the person straight away. A confirmation ticket still has to
   *      be generated for every successful booking, using generateTicket()
   *      from src/tickets/ticket.generator.ts. That function takes about
   *      three seconds and you cannot change it.
   *
   *   4. Leave the rest of the app able to answer requests the whole time.
   *      GET /health must stay fast while tickets are being generated.
   *
   * What to return:
   *
   *   Booked    -> any 2xx, and include the booking id, like { id, status }
   *   Rejected  -> any 4xx with a message saying why (full, or already booked)
   *
   * What you have to work with:
   *
   *   this.db       see src/db/db.service.ts
   *   this.tickets  see src/tickets/tickets.queue.ts
   *
   * Check your work with `npm run test:seats` and `npm run test:speed`.
   * Delete this comment when you are done.
   */
  @Post(':id/book')
  async book(@Param('id') eventId: string, @Body() body: BookRequest) {
    throw new Error('Not built yet. This endpoint is your task.');
  }
}
