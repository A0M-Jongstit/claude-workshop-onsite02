# Implementation Spec — v1: real persistence on Vercel + Supabase

**Status:** approved, ready to build. Every decision below was settled in a design interview; nothing here is open for re-litigation. If you hit something this spec does not cover, follow the existing conventions in [CLAUDE.md](../CLAUDE.md) and the vocabulary in [CONTEXT.md](../CONTEXT.md).

**Goal:** turn the in-memory parking-booking mock into a working internal tool deployed on Vercel, where reservations are stored in Supabase Postgres and survive reloads, deploys, and concurrent users.

**Read first:**

- [CONTEXT.md](../CONTEXT.md) — the vocabulary. `Reservation`, `Slot Hold`, `Atomic Time Slot`, `Full Day`, `Spot`, `Booker`, `Booking Reference`. Use these names in code. "Booking" is a banned word.
- [docs/adr/0001-atomic-slot-holds.md](adr/0001-atomic-slot-holds.md) — why occupancy is stored per atomic slot with a unique constraint.
- [docs/adr/0002-single-database-with-test-phone-prefix.md](adr/0002-single-database-with-test-phone-prefix.md) — why tests share the production database and how they stay safe.
- `node_modules/next/dist/docs/` — this is Next.js **16.3.1** and it differs from what you probably remember. Specifics you need are listed in §11.

---

## 1. Scope

### In scope

1. Supabase Postgres schema + migrations committed to the repo.
2. Four JSON endpoints as Route Handlers (§5).
3. Booking wizard writes through the API; availability is read from the database.
4. Server-authoritative dates in `Asia/Bangkok`; past dates and already-started slots rejected server-side.
5. Reservation lookup (`ref` + `phone`) and cancellation — a new third view.
6. `spots` as a database table with `is_active`, so a spot can be taken out of service without a deploy.
7. Playwright tests rewritten against the real database, isolated per ADR-0002.
8. Deployed and working on Vercel.

### Explicitly out of scope for v1 — do not build these

- **No login, no Supabase Auth, no OAuth.** Ownership of a Reservation is proven by `ref` + `phone` matching. Nothing else.
- **No admin UI.** The Supabase dashboard is the admin tool. Do not build `/admin`.
- **No realtime / websockets.** Availability is refetched, not pushed.
- **No email/SMS confirmation.**
- **No multi-site / multi-tenant abstraction.** One site, 30 spots, hardcoded zones A/B/C.
- **No `cacheComponents`, no `use cache`, no ISR on booking data.** Availability is read from Postgres on every request. Serverless cache does not persist across instances or deploys (`use-cache.md:198-216`), so caching it would only create lies.

---

## 2. Settled decisions (the "why", so you don't redesign these)

| #   | Decision                                                                 | Rationale                                                                                                                                                       |
| --- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Real internal tool, small scale (tens of users, one site)                | Correctness matters; scale does not. No sharding, no queues, no caching layer.                                                                                  |
| D2  | Light identity — no accounts. A Reservation belongs to a phone number    | Keeps the existing 4-step Thai UX untouched; still gives an ownership rule.                                                                                     |
| D3  | Supabase Postgres, accessed **only from the server**                     | The anon key is public. All reads and writes go through Route Handlers using the service role key. No `NEXT_PUBLIC_SUPABASE_*` variables exist in this project. |
| D4  | Occupancy = atomic Slot Holds + `UNIQUE (spot_id, date, slot)`           | See ADR-0001. The database, not JavaScript, prevents double-booking.                                                                                            |
| D5  | 1 spot per phone per date; max 14 days ahead                             | Cheap abuse prevention. The per-day cap is a partial unique index, i.e. a hard constraint.                                                                      |
| D6  | Server clock, `Asia/Bangkok`, hardcoded                                  | Vercel runs UTC; users are in Thailand. Never trust a client-supplied date.                                                                                     |
| D7  | Availability grid stays public; Reservation details need `ref` + `phone` | The grid contains no PII. Reservation rows contain name and phone.                                                                                              |
| D8  | Error `code` in English from the API; Thai copy lives in components      | Matches the existing convention: user-facing text Thai, code English.                                                                                           |
| D9  | Writes go through a Postgres function, not multiple client calls         | `@supabase/supabase-js` has no transactions. A reservation + its slot holds must be all-or-nothing.                                                             |
| D10 | One database; tests isolated by phone prefix `09000000`                  | See ADR-0002.                                                                                                                                                   |

---

## 3. Human setup (do this before coding; ask the user to run the steps you cannot)

The user already has a Supabase account (GitHub login) and a Vercel account.

1. Create a Supabase project (region Singapore — closest to Thailand). Note the **project ref**, **project URL**, and **service role key** (Settings → API).
2. `npm i @supabase/supabase-js` and `npm i -D supabase`.
3. `npx supabase login`, then `npx supabase link --project-ref <ref>`.
4. Apply migrations with `npx supabase db push`. **Docker is not installed on this machine and is not needed** — `db push` targets the linked remote project. Do not run `npx supabase start`.
   - Fallback only if the CLI cannot authenticate: paste the migration SQL into the dashboard SQL editor. The file in `supabase/migrations/` remains the source of truth either way. **Never create a table by clicking in the dashboard.**
5. `.env.local` (git-ignored — verify `.gitignore` covers it):
   ```
   SUPABASE_URL=https://<ref>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<service role key>
   MAX_ADVANCE_DAYS=14
   ```
6. Vercel: import the GitHub repo, set the same three variables for Preview and Production, deploy. The old `index.html` / GitHub Pages redirect is dead — this app needs a server.

---

## 4. Database

Migration filenames are generated by `npx supabase migration new <name>`, which timestamps them so they apply in order. The three files below already exist as `supabase/migrations/20260818080955_init.sql`, `..._create_reservation_fn.sql`, and `..._cancel_reservation_fn.sql`.

`20260818080955_init.sql` — constraint names are load-bearing; the API distinguishes error cases by them.

```sql
-- Spots -----------------------------------------------------------------
create table spots (
  id         text primary key,
  zone       text    not null check (zone in ('A', 'B', 'C')),
  number     text    not null,
  is_active  boolean not null default true,
  sort_order integer not null
);

insert into spots (id, zone, number, sort_order)
select z.zone || n.n, z.zone, z.zone || n.n,
       (z.ord - 1) * 10 + n.n
from (values ('A', 1), ('B', 2), ('C', 3)) as z(zone, ord),
     generate_series(1, 10) as n(n);

-- Reservations ----------------------------------------------------------
create sequence reservation_ref_seq start 1;

create table reservations (
  id             uuid primary key default gen_random_uuid(),
  ref            text not null default 'PK-' || lpad(nextval('reservation_ref_seq')::text, 4, '0'),
  spot_id        text not null references spots (id),
  date           date not null,
  requested_slot text not null check (requested_slot in ('morning', 'afternoon', 'evening', 'fullday')),
  name           text not null,
  phone          text not null,
  created_at     timestamptz not null default now(),
  cancelled_at   timestamptz,
  constraint reservations_ref_key unique (ref)
);

-- D5: one live reservation per phone per date, enforced by the database.
create unique index one_reservation_per_phone_per_day
  on reservations (phone, date)
  where cancelled_at is null;

create index reservations_lookup on reservations (ref, phone);

-- Slot Holds ------------------------------------------------------------
-- One row per Spot / date / ATOMIC slot. 'fullday' never appears here.
create table slot_holds (
  id             uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references reservations (id) on delete cascade,
  spot_id        text not null references spots (id),
  date           date not null,
  slot           text not null check (slot in ('morning', 'afternoon', 'evening')),
  constraint slot_holds_spot_date_slot_key unique (spot_id, date, slot)
);

create index slot_holds_by_date on slot_holds (date);

-- RLS: on, with no policies. The service role bypasses RLS; nothing else
-- can read or write. There is deliberately no public policy (D3).
alter table spots        enable row level security;
alter table reservations enable row level security;
alter table slot_holds   enable row level security;
```

### 4.1 Write function

`20260818080957_create_reservation_fn.sql`:

```sql
create or replace function create_reservation(
  p_spot_id text,
  p_date    date,
  p_slot    text,
  p_name    text,
  p_phone   text,
  p_max_advance_days integer
) returns table (ok boolean, code text, ref text)
language plpgsql
as $$
declare
  v_ref        text;
  v_today      date := (now() at time zone 'Asia/Bangkok')::date;
  v_hour       integer := extract(hour from (now() at time zone 'Asia/Bangkok'));
  v_slots      text[];
  v_constraint text;
begin
  -- Full Day expands to the three atomic slots (ADR-0001).
  v_slots := case p_slot
    when 'fullday' then array['morning', 'afternoon', 'evening']
    else array[p_slot]
  end;

  if p_date < v_today then
    return query select false, 'SLOT_IN_PAST', null::text; return;
  end if;

  -- An atomic slot that has already started today cannot be booked.
  -- Slot start hours: morning 8, afternoon 12, evening 16.
  if p_date = v_today and (
       (p_slot = 'morning'   and v_hour >= 8)  or
       (p_slot = 'afternoon' and v_hour >= 12) or
       (p_slot = 'evening'   and v_hour >= 16) or
       (p_slot = 'fullday'   and v_hour >= 8)
     ) then
    return query select false, 'SLOT_IN_PAST', null::text; return;
  end if;

  if p_date > v_today + p_max_advance_days then
    return query select false, 'DATE_TOO_FAR', null::text; return;
  end if;

  if not exists (select 1 from spots s where s.id = p_spot_id and s.is_active) then
    return query select false, 'SPOT_UNAVAILABLE', null::text; return;
  end if;

  begin
    insert into reservations (spot_id, date, requested_slot, name, phone)
    values (p_spot_id, p_date, p_slot, p_name, p_phone)
    returning reservations.ref into v_ref;

    insert into slot_holds (reservation_id, spot_id, date, slot)
    select r.id, p_spot_id, p_date, s
    from reservations r, unnest(v_slots) as s
    where r.ref = v_ref;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'one_reservation_per_phone_per_day' then
      return query select false, 'DAILY_LIMIT_REACHED', null::text; return;
    else
      return query select false, 'SLOT_TAKEN', null::text; return;
    end if;
  end;

  return query select true, null::text, v_ref;
end;
$$;
```

Notes you must not "clean up":

- The inner `begin ... exception ... end` block is what makes the two inserts atomic. An exception rolls back everything inside that block, so a taken slot cannot leave an orphan reservation row.
- `get stacked diagnostics ... constraint_name` is how we tell `SLOT_TAKEN` apart from `DAILY_LIMIT_REACHED`. Do not parse error strings.
- Do **not** use `on conflict do nothing` — we must know that a conflict happened.
- "Today" and the current hour are computed inside the database in `Asia/Bangkok` (D6). No caller supplies them.

### 4.2 Cancel function

`20260818080959_cancel_reservation_fn.sql`:

```sql
create or replace function cancel_reservation(p_ref text, p_phone text)
returns table (ok boolean, code text)
language plpgsql
as $$
declare
  v_id    uuid;
  v_date  date;
  v_today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  select r.id, r.date into v_id, v_date
  from reservations r
  where r.ref = p_ref and r.phone = p_phone and r.cancelled_at is null;

  if v_id is null then
    -- Same answer for "no such ref" and "wrong phone" (D7).
    return query select false, 'NOT_FOUND'; return;
  end if;

  if v_date < v_today then
    return query select false, 'CANNOT_CANCEL_PAST'; return;
  end if;

  -- Slot Holds must be DELETED, not flagged, or the Spot stays blocked forever.
  delete from slot_holds where reservation_id = v_id;
  update reservations set cancelled_at = now() where id = v_id;

  return query select true, null::text;
end;
$$;
```

---

## 5. API contract

All four are Route Handlers under `app/api/`. Do **not** export `runtime` — Node.js is the default and `'edge'` is deprecated in Next 16 (`runtime.md:18-24`). Do not use Server Actions for these; the contract must be directly callable by tests, and Server Action IDs rotate on every deploy (`server-actions.md:172-181`).

Error responses are always:

```json
{ "error": { "code": "SLOT_TAKEN", "message": "spot A3 is already held for 2026-08-20 morning" } }
```

`message` is English, for logs and debugging only. **Never render `message` to a user** — the UI maps `code` to Thai copy (§7.4).

### 5.1 `GET /api/availability?date=YYYY-MM-DD`

Public, no PII. `date` defaults to today in `Asia/Bangkok` if omitted; a malformed date is `400 VALIDATION_ERROR`.

```json
{
  "date": "2026-08-20",
  "today": "2026-08-18",
  "maxDate": "2026-09-01",
  "spots": [
    { "id": "A1", "zone": "A", "number": "A1", "available": { "morning": true, "afternoon": false, "evening": true } }
  ],
  "summary": { "free": 21, "partial": 7, "full": 2 }
}
```

Implementation: two plain selects (active `spots`, plus `slot_holds` for that date), combined in TypeScript. No RPC, no joins needed at this size. `summary` uses the same rule as the current [StatusView.tsx:16-27](../components/StatusView.tsx#L16-L27): all three atomic slots free → `free`, none free → `full`, otherwise `partial`.

`today` and `maxDate` are returned so the client never computes dates itself.

### 5.2 `POST /api/reservations`

```json
{ "date": "2026-08-20", "timeSlot": "fullday", "spotId": "A1", "name": "สมชาย ใจดี", "phone": "0812345678" }
```

→ `201`

```json
{ "ref": "PK-0007", "date": "2026-08-20", "timeSlot": "fullday", "spotId": "A1", "spotLabel": "โซน A - ช่อง A1" }
```

Validate the body in the handler, then call `create_reservation` and map its `code` straight through:

| Condition                                            | Status | `code`                |
| ---------------------------------------------------- | ------ | --------------------- |
| Body fails validation (§6)                           | 400    | `VALIDATION_ERROR`    |
| Date in the past, or that slot already started today | 400    | `SLOT_IN_PAST`        |
| More than `MAX_ADVANCE_DAYS` ahead                   | 400    | `DATE_TOO_FAR`        |
| Spot unknown or `is_active = false`                  | 409    | `SPOT_UNAVAILABLE`    |
| Any of the requested atomic slots already held       | 409    | `SLOT_TAKEN`          |
| Phone already has a live reservation that date       | 409    | `DAILY_LIMIT_REACHED` |

### 5.3 `POST /api/reservations/lookup`

POST, not GET, so the reference and phone number never appear in a URL or Vercel access log.

```json
{ "ref": "PK-0007", "phone": "0812345678" }
```

→ `200` with `{ ref, spotId, spotLabel, zone, date, timeSlot, name, phone, canCancel }` (`canCancel` = date is today or later), or `404 NOT_FOUND`.

**A wrong phone and a nonexistent ref must be indistinguishable** — identical status, identical code, identical timing characteristics. Otherwise this endpoint becomes a tool for discovering which phone numbers hold reservations. Add basic rate limiting: at most 10 attempts per IP per minute, in-memory per instance is acceptable for v1 → `429 TOO_MANY_ATTEMPTS`.

### 5.4 `DELETE /api/reservations/[ref]`

Body: `{ "phone": "0812345678" }`. Calls `cancel_reservation`. → `200 { "ok": true }`, or `404 NOT_FOUND`, or `409 CANNOT_CANCEL_PAST`.

`params` is a **Promise** in Next 16: `const { ref } = await params` (`route.md:82-103`). Use the generated `RouteContext<'/api/reservations/[ref]'>` type.

---

## 6. Validation rules (server-side, authoritative)

The client keeps its current inline validation for responsiveness, but the server re-validates everything. The regexes must match the existing UI messages in [ParkingApp.tsx:48-58](../components/ParkingApp.tsx#L48-L58).

- `name`: trimmed, 1–100 chars, not empty.
- `phone`: `/^0[0-9]{9}$/` after trimming.
- `date`: `/^\d{4}-\d{2}-\d{2}$/` and a real calendar date.
- `timeSlot`: one of `morning | afternoon | evening | fullday`.
- `spotId`: matches an active row in `spots`.
- Everything else in the body is ignored, never echoed back.

---

## 7. Frontend changes

### 7.1 `lib/parking.ts`

- Split `Booking` into:
  ```ts
  export type AtomicTimeSlotId = 'morning' | 'afternoon' | 'evening';
  export type TimeSlotId = AtomicTimeSlotId | 'fullday';

  export interface Reservation {
    ref: string;
    spotId: string;
    date: string;
    timeSlot: TimeSlotId;
    name: string;
    phone: string;
  }

  export interface SpotAvailability {
    id: string;
    zone: Zone;
    number: string;
    available: Record<AtomicTimeSlotId, boolean>;
  }
  ```
- Delete `generateSpots()`, `seedBookings()`, `isAvailable()`, `overlaps()`, `slotRange()`. Spots now come from the database; availability comes from the API; overlap is prevented by the schema (ADR-0001). Deleting these is part of the task — leaving them means two sources of truth.
- Keep `TIME_SLOT_OPTIONS`, `ZONES`, `timeSlotLabel()`, `formatDate()`. Add `ATOMIC_TIME_SLOTS` for the three real slots so components stop filtering `fullday` out by hand ([StatusView.tsx:14](../components/StatusView.tsx#L14)).
- `lib/parking.ts` stays framework-agnostic: no `fetch`, no React, no Supabase.

### 7.2 New files

- **`lib/db.ts`** — the only place that constructs a Supabase client. Reads `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `process.env` and nothing else (this is the escape hatch ADR-0002 depends on). Throw a clear error at first use if either is missing. `createClient(url, key, { auth: { persistSession: false } })`. Never import this file from a `'use client'` component.
- **`lib/time.ts`** — `bangkokToday(): string` via `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' })` (yields `YYYY-MM-DD`), and `maxBookableDate()`. Server-only.
- **`components/LookupView.tsx`** — the third view: two inputs (ref + phone), a result card, and a cancel button with a confirm step.

### 7.3 Data flow

- `app/page.tsx` becomes an **async Server Component**: fetch today's availability directly through `lib/db.ts` (not through `fetch('/api/...')` — no HTTP round trip to yourself), and pass it to `ParkingApp` as the initial value.
- `ParkingApp` keeps `useState` for view/step/form, but availability now comes from props initially, and is refetched from `GET /api/availability` whenever the selected date changes and after a successful reservation. Add `loading` and `error` state — the UI currently has neither, and every action can now fail.
- `confirmBooking()` becomes async: `POST /api/reservations` → on `201` store the returned `ref` and go to step 4; on `409 SLOT_TAKEN` go **back to step 1**, refetch availability, and show the Thai message. Disable the confirm button while the request is in flight so a double-click cannot produce two reservations.
- Delete the module-scope `const today = new Date()...` at [ParkingApp.tsx:20](../components/ParkingApp.tsx#L20) — that is the browser's timezone. `today` and `maxDate` come from the server payload.
- Delete the `PK-` generation at [ParkingApp.tsx:61](../components/ParkingApp.tsx#L61); the reference is assigned by the database sequence and returned by the API.
- `Header` gains a third nav entry for the lookup view (`view: 'booking' | 'status' | 'lookup'`).
- Update the footer at [ParkingApp.tsx:104](../components/ParkingApp.tsx#L104) — it currently claims "ไม่มีการเชื่อมต่อฐานข้อมูลจริง", which will no longer be true.

### 7.4 Thai copy for the new states

Add these to the component that renders them; do not invent new wording elsewhere.

| `code`                | Thai message                                               |
| --------------------- | ---------------------------------------------------------- |
| `SLOT_TAKEN`          | `ช่องจอดนี้ถูกจองแล้ว กรุณาเลือกช่องอื่น`                  |
| `DAILY_LIMIT_REACHED` | `เบอร์นี้มีการจองในวันดังกล่าวแล้ว จองได้ 1 ช่องต่อวัน`    |
| `SLOT_IN_PAST`        | `ไม่สามารถจองย้อนหลังหรือช่วงเวลาที่ผ่านไปแล้ว`            |
| `DATE_TOO_FAR`        | `จองล่วงหน้าได้ไม่เกิน 14 วัน`                             |
| `SPOT_UNAVAILABLE`    | `ช่องจอดนี้ปิดให้บริการชั่วคราว`                           |
| `NOT_FOUND` (lookup)  | `ไม่พบข้อมูลการจอง กรุณาตรวจสอบรหัสการจองและเบอร์โทรศัพท์` |
| `CANNOT_CANCEL_PAST`  | `ไม่สามารถยกเลิกการจองที่ผ่านไปแล้ว`                       |
| `TOO_MANY_ATTEMPTS`   | `ลองใหม่มากเกินไป กรุณารอสักครู่`                          |
| network / 500         | `เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง`                      |
| loading               | `กำลังโหลด...` / on the confirm button: `กำลังบันทึก...`   |

Also: dates beyond `maxDate` must be unselectable (`max` on the date input), and atomic slots that have already started today must render disabled — server rejection is the backstop, not the primary UX.

---

## 8. Tests

Rewrite [tests/booking.spec.js](../tests/booking.spec.js) rather than deleting it. The existing validation-only case ([booking.spec.js:23-32](../tests/booking.spec.js#L23-L32)) needs no behavioural change.

**Isolation rules, from ADR-0002 — these are not negotiable:**

- Every reservation a test creates uses a phone starting `09000000` (e.g. `0900000001`).
- `globalSetup` and `globalTeardown` in `playwright.config.js` both run the same cleanup: delete slot holds and reservations `where phone like '09000000%'`. Cleaning up front is what makes a crashed run harmless.
- **No `TRUNCATE`. No delete without a `WHERE` on the phone prefix.** A cleanup helper that can delete a real reservation is a failing review, regardless of whether tests pass.
- Tests must not assume an empty database. Pick a target spot by reading `GET /api/availability` and choosing one that is actually free, rather than hardcoding `A1`.

**Required coverage:**

1. Golden path: pick date/slot/spot → step 2 → step 3 → confirm → success screen shows a `PK-XXXX` ref.
2. Validation: empty name and a malformed phone both block step 2, with the existing Thai messages.
3. A spot already held for an atomic slot renders disabled and cannot be selected.
4. Booking `fullday` makes the same spot unavailable for `morning`, `afternoon`, **and** `evening` — this is the ADR-0001 invariant, and the bug this whole design exists to prevent.
5. `409 SLOT_TAKEN`: reserve a spot via the API, then attempt the same spot+slot through the UI on a stale grid → wizard returns to step 1 and shows the Thai message. (Hit the API directly with `request.post()` to create the conflict; do not try to drive two browsers into a real race.)
6. Second reservation with the same phone on the same date → `DAILY_LIMIT_REACHED`.
7. Past date and a slot that already started today are both rejected.
8. Lookup: correct `ref` + `phone` shows the reservation; correct `ref` with a wrong phone returns the _same_ not-found response.
9. Cancel: after cancelling, the spot is available again in `GET /api/availability`. (Direct regression test for "delete the slot holds, don't just flag the reservation".)
10. Persistence: create a reservation, reload the page, and it is still reflected in the availability grid. This is the whole point of the release.

Cases 4, 5, 6, 9, and 10 are new and are the reason the suite survives. `npm test` must be green before this is considered done.

---

## 9. Definition of done

1. `npm run lint`, `npm run format:check`, and `npm test` all pass.
2. `npm run build` succeeds.
3. `npm run dev` and click through by hand: book a spot, reload, see it persist; check the status grid; look up the ref; cancel it; see the spot freed. Playwright checks behaviour, not visual correctness — CLAUDE.md requires this manual pass for UI-visible changes.
4. Deployed to Vercel with the three environment variables set, and the same manual pass done against the deployed URL.
5. `CLAUDE.md` updated: it currently states the app is "a pure frontend mock" with "no backend/API" and that state is "in-memory and client-side only". All three claims become false. Update the Architecture and Testing sections, and add the Supabase setup to Running.
6. `supabase/migrations/` committed. A fresh Supabase project must be reproducible from the repo alone.

---

## 10. Suggested commit sequence

Each step should leave the repo building and testable.

1. `supabase/migrations/*` + `lib/db.ts` + `lib/time.ts` + dependencies.
2. `GET /api/availability` + `app/page.tsx` as a Server Component + `StatusView` reading real data (booking still uses local state).
3. `POST /api/reservations` + wizard writes through it, with loading/error states.
4. `LookupView` + lookup and cancel endpoints + `Header` third view.
5. Test rewrite (cleanup fixtures first, then the ten cases).
6. `CLAUDE.md` + footer copy + deploy.

---

## 11. Next.js 16.3.1 gotchas (verified against the bundled docs)

These bit the previous plan; do not rediscover them.

- **`context.params` is a `Promise`** — `const { ref } = await params`. Same for `cookies()` and `headers()`. (`route.md:82-103`)
- **`runtime = 'edge'` and `preferredRegion` are deprecated.** Do not export either; Node is the default and is what a database driver needs. (`runtime.md:18-24`)
- **Route Handlers are not cached** by default, and only `GET` can opt in. Leave it that way. (`15-route-handlers.md:49-85`)
- **`revalidateTag(tag)` with one argument is a TypeScript error** — it needs a profile, e.g. `revalidateTag('availability', 'max')`. We should not need it at all: refetch from the client instead. (`revalidateTag.md:19-58`)
- **`middleware.ts` is now `proxy.ts`** with an exported `proxy` function. Only relevant if you add rate limiting there — don't; keep it in the handler for v1. (`proxy.md:11`)
- **Env vars without `NEXT_PUBLIC_` are server-only** and must stay that way. `SUPABASE_SERVICE_ROLE_KEY` in a client bundle is a full database breach. (`guides/environment-variables.md:154-242`)
- **Node.js 20.9+ required**; this machine has 24.19. Turbopack is the default builder. `next lint` was removed — `npm run lint` already calls `eslint .` directly.
- CLAUDE.md carries a "This is NOT the Next.js you know" block that `next dev` rewrites on every run. If it shows up in your diff, commit it with your work; deleting it just recreates the change.
