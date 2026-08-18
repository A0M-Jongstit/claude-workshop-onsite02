---
status: accepted
---

# One Supabase database; tests are isolated by phone prefix, never by TRUNCATE

We run end-to-end tests against the same Supabase database the deployed app uses, rather than a second Supabase project. A dedicated test project would be properly isolated, but Supabase's free tier pauses projects after about a week of inactivity, so a rarely-used test database fails with connection errors that look like real bugs — and at the time of this decision the app has no real users and therefore no data to protect. Reservations are also capped at 14 days ahead, so test data cannot be hidden in the far future; it necessarily lives among real dates.

Test isolation is therefore by **data**, not by database: tests only ever write reservations whose phone number starts with `09000000`, and cleanup deletes exactly that prefix, both before and after a run (so a crashed run cannot poison the next one).

## Consequences

- **`TRUNCATE`, and any delete without a `WHERE` clause, is forbidden in this repo.** The risk this decision accepts is not messy test data; it is an over-broad delete running against real reservations. A cleanup statement without a phone filter is a bug, not a shortcut.
- Real Bookers must never be issued a phone number starting with `09000000`. Thai mobile numbers in that range are not currently assigned, which is why the prefix was chosen.
- All database access is configured purely from environment variables in `lib/db.ts`, so moving tests to a separate project later is an `.env.test` change with no code change. That escape hatch is the price of this decision — keep it working.
