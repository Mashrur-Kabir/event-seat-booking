import { Controller, Get, Param } from '@nestjs/common';
import { DbService } from '../db/db.service';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly db: DbService) {}

  /**
   * Build this one too. It is the smaller of the two.
   *
   *   GET /bookings/:id
   *
   * Return the booking: who it is for, its status, and the ticket code once
   * the ticket has been generated. Return a 404 if there is no such booking.
   *
   * Someone who has just booked will poll this to find out when their ticket
   * is ready, so it needs to be quick.
   */
  @Get(':id')
  async findOne(@Param('id') bookingId: string) {
    throw new Error('Not built yet. This endpoint is your task.');
  }
}
