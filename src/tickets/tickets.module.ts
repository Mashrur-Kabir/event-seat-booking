import { Module } from '@nestjs/common';
import { TicketsQueue } from './tickets.queue';

@Module({
  providers: [TicketsQueue],
  exports: [TicketsQueue],
})
export class TicketsModule {}
