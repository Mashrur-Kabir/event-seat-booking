# Event seat booking

## How do I run it?

Needs Docker Desktop and Node 20+.
npm install, then npm run setup (starts Postgres and Redis, creates tables),
then npm run dev (API on :3030 plus the background worker).
Tests, in a second terminal: npm run test:seats and npm run test:speed.

POST /events/:id/book body { "name", "email" } -> 201 { id, status: "pending" }
400 bad input, 404 no such event, 409 full or already booked
GET /bookings/:id -> { id, eventId, name, status, ticketCode, createdAt }, or 404

Schema change: bookings now has UNIQUE (event_id, email) and a CHECK on status.

## How do I stop more people booking than there are seats?

The booking runs in one database transaction that starts with
SELECT ... FROM events WHERE id = $1 FOR UPDATE. That locks the event's row, so
bookings for the same event happen one at a time: check duplicate, count seats,
insert. Different events do not block each other.
Without the lock, two requests could both read "4 booked", both pass the
check, and both insert, giving 6 people for 5 seats (a check-then-act race).
The UNIQUE (event_id, email) constraint is the same kind of guard for
duplicate emails. Emails are trimmed and lower-cased first.

## Why can the ticket generator not run inside the booking endpoint?

generateTicket is a synchronous CPU loop of about 3 s. Node runs JavaScript on
one thread, so while it runs the event loop is blocked: no other request,
including /health, can be answered, and the person waiting would see a 3 s
response. 20 bookings would take about 60 s one after another. So the endpoint
only saves the booking and adds a job to the queue. A separate worker process
runs the slow function, so the API process is never blocked.

## If ticket generation fails or the server restarts halfway, what happens?

- Generation throws: BullMQ retries up to 3 times with backoff. After that the
  booking stays "pending" forever. Nothing re-queues it.
- Worker restarts mid-job: the lock expires and BullMQ usually re-runs the job.
  The handler is safe to repeat (it skips confirmed bookings and updates only
  rows still pending). If it stalls more than once, the job is failed.
- API crashes, or Redis is down, after the booking is saved but before the job
  is queued: the booking stays "pending" with no job. This gap is not fixed.
  Fix would be a transactional outbox or a sweeper that re-queues old pending
  bookings.
- Also: GET /bookings/:id has no authentication and ids are sequential, so
  anyone could read another booking's ticket code. Real fix: auth or an
  unguessable booking reference. Email is not returned.

## Where did I use AI?

I used Claude for ai. The standard website, not Claude Code.

-I used it to solve the race condition first. I fixed the `schema.sql` and added UNIQUE (event_id, email). The database itself now refuses a second booking with the same email for the same event.

-Then I used it for `src/events/events.controller.ts` (the booking endpoint). Inside a transaction, I locked the event with SELECT ... FOR UPDATE. So other people booking this event must wait their turn. This solves Problem A. If all is fine, it saves the booking as pending.

-Then I used it for `src/worker.ts` and fill in the TODO. It now Looks up the booking, skips it if it is already confirmed, and Saves the ticket code and changes the status to confirmed. This solves Problem B.

-Claude gave me fixes on other files like `src/bookings/bookings.controller.ts` (the check-status endpoint) where it looks up a booking by id and returns it, or a 404 if it doesn't exist. And in `src/tickets/tickets.queue.ts` (small change) where it let add() accept an optional third argument. I use it to give each job a fixed name like ticket-7, so one booking can never create two ticket jobs.

-I used claude to create a new small helper, `src/common/parse-id.ts`. This is the one thing I added outside of the requirement. It checks that the id in the URL is a normal number. If someone sends /bookings/abc, they get a clean 400 error instead of a crash.
