import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Logger,
  NotFoundException,
  Param,
  Post,
} from "@nestjs/common";
import { parseId } from "../common/parse-id";
import { DbService } from "../db/db.service";
import { TicketsQueue } from "../tickets/tickets.queue";

type BookRequest = {
  name: string;
  email: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UNIQUE_VIOLATION = "23505";

@Controller("events")
export class EventsController {
  private readonly logger = new Logger(EventsController.name);

  constructor(
    private readonly db: DbService,
    private readonly tickets: TicketsQueue,
  ) {}

  @Post(":id/book")
  async book(@Param("id") rawEventId: string, @Body() body: BookRequest) {
    const eventId = parseId(rawEventId, "event id");
    const { name, email } = this.validate(body);

    let booking: { id: number; status: string };
    try {
      booking = await this.db.transaction(async (client) => {
        // Lock this event's row. Anyone else booking the same event waits
        // here until we commit, so the count below cannot go stale.
        const event = await client.query(
          "SELECT capacity FROM events WHERE id = $1 FOR UPDATE",
          [eventId],
        );
        if (event.rows.length === 0) {
          throw new NotFoundException("Event not found");
        }

        const existing = await client.query(
          "SELECT 1 FROM bookings WHERE event_id = $1 AND email = $2",
          [eventId, email],
        );
        if (existing.rows.length > 0) {
          throw new ConflictException(
            "This email has already booked this event",
          );
        }

        const taken = await client.query(
          "SELECT COUNT(*)::int AS count FROM bookings WHERE event_id = $1",
          [eventId],
        );
        if (taken.rows[0].count >= event.rows[0].capacity) {
          throw new ConflictException("This event is fully booked");
        }

        const inserted = await client.query(
          `INSERT INTO bookings (event_id, name, email)
           VALUES ($1, $2, $3)
           RETURNING id, status`,
          [eventId, name, email],
        );
        return inserted.rows[0];
      });
    } catch (error) {
      // Safety net: the database itself also refuses a duplicate email.
      if ((error as any)?.code === UNIQUE_VIOLATION) {
        throw new ConflictException("This email has already booked this event");
      }
      throw error;
    }

    // Only after the booking is saved: hand the slow work to the worker.
    // The jobId makes sure one booking can never create two ticket jobs.
    try {
      await this.tickets.add(
        "generate-ticket",
        { bookingId: booking.id },
        { jobId: `ticket-${booking.id}` },
      );
    } catch (error) {
      // The seat is already booked, so do not fail the request. The booking
      // stays 'pending'. See the README for what this means.
      this.logger.error(
        `Booking ${booking.id} saved but its ticket job could not be queued: ${(error as Error).message}`,
      );
    }

    return { id: booking.id, status: booking.status };
  }

  private validate(body: BookRequest): { name: string; email: string } {
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

    if (name.length < 1 || name.length > 100) {
      throw new BadRequestException("name is required (1-100 characters)");
    }
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      throw new BadRequestException("email must be a valid email address");
    }
    return { name, email };
  }
}
