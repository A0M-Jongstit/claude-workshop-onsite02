-- Parking booking: initial schema.
-- Occupancy is stored as atomic Slot Holds (morning/afternoon/evening only)
-- so that a database constraint, not application code, prevents double-booking.
-- See docs/adr/0001-atomic-slot-holds.md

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
from (values ('A', 1), ('B', 2), ('C', 3)) as z (zone, ord),
     generate_series(1, 10) as n (n);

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

-- One live reservation per phone per date, enforced by the database so that
-- two concurrent requests from the same phone cannot both slip through.
-- Raising this limit requires a migration, not a config change.
create unique index one_reservation_per_phone_per_day
  on reservations (phone, date)
  where cancelled_at is null;

create index reservations_lookup on reservations (ref, phone);

-- Slot Holds ------------------------------------------------------------
-- One row per Spot / date / ATOMIC slot. 'fullday' never appears here; it is
-- expanded into three rows sharing one reservation.
create table slot_holds (
  id             uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references reservations (id) on delete cascade,
  spot_id        text not null references spots (id),
  date           date not null,
  slot           text not null check (slot in ('morning', 'afternoon', 'evening')),
  constraint slot_holds_spot_date_slot_key unique (spot_id, date, slot)
);

create index slot_holds_by_date on slot_holds (date);

-- Row level security is enabled with NO policies: the service role bypasses
-- RLS, and nothing else can read or write. All access goes through the app's
-- server-side route handlers. There is deliberately no public policy.
alter table spots        enable row level security;
alter table reservations enable row level security;
alter table slot_holds   enable row level security;
