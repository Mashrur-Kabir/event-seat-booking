import { Controller, Get, NotFoundException, Param } from "@nestjs/common";
import { parseId } from "../common/parse-id";
import { DbService } from "../db/db.service";

@Controller("bookings")
export class BookingsController {
  constructor(private readonly db: DbService) {}

  @Get(":id")
  async findOne(@Param("id") rawBookingId: string) {
    const bookingId = parseId(rawBookingId, "booking id");

    // Primary-key lookup, so it is fast. The email is not returned.
    const rows = await this.db.query(
      `SELECT id,
              event_id    AS "eventId",
              name,
              status,
              ticket_code AS "ticketCode",
              created_at  AS "createdAt"
         FROM bookings
        WHERE id = $1`,
      [bookingId],
    );

    if (rows.length === 0) {
      throw new NotFoundException("Booking not found");
    }
    return rows[0];
  }
}
