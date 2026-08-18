---
status: accepted
---

# Occupancy is stored as atomic Slot Holds, enforced by a database constraint

A Reservation may cover a Full Day, which overlaps the morning, afternoon, and evening Time Slots — so storing the Booker's chosen slot verbatim (including `fullday`) makes "is this Spot free?" an overlap calculation that no single-column database constraint can express. Because the app runs as many concurrent serverless functions on Vercel with no shared memory, an overlap check in application code cannot prevent two simultaneous requests from both booking the same Spot.

We therefore store occupancy as **Slot Holds**: one row per Spot / date / atomic Time Slot (morning, afternoon, evening only), with a `UNIQUE (spot_id, date, slot)` constraint. `fullday` is expanded at write time into three Slot Holds that share one Reservation and one Booking Reference. Double-booking becomes physically impossible rather than merely unlikely, and the loser of a race gets a clean unique-violation to translate into `409 SLOT_TAKEN`.

## Consequences

- `overlaps()` and `slotRange()` disappear from the write path. Overlap is no longer computed anywhere; it is prevented by the schema.
- A Reservation owns 1 or 3 Slot Holds. Any code that counts rows to count bookings is wrong.
- Cancelling must **delete** the Slot Hold rows, not just mark the Reservation cancelled — otherwise the unique constraint keeps the Spot blocked forever. The Reservation row is kept with `cancelled_at` set, for history.
- Adding a fourth atomic Time Slot is a migration, not a config change. This is deliberate: the atomic slots are the grain of the whole system.
