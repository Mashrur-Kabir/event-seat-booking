import { BadRequestException } from "@nestjs/common";

/** Turns a URL value like "12" into the number 12, or answers 400. */
export function parseId(raw: string, label = "id"): number {
  // Up to 9 digits keeps it inside Postgres' INTEGER range.
  if (!/^\d{1,9}$/.test(raw) || Number(raw) < 1) {
    throw new BadRequestException(`${label} must be a positive whole number`);
  }
  return Number(raw);
}
