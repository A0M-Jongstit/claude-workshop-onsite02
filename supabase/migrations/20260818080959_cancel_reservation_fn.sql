-- Cancelling deletes the slot holds and flags the reservation. Deleting the
-- holds is mandatory: the unique constraint would otherwise keep the spot
-- blocked forever. See docs/adr/0001-atomic-slot-holds.md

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
    -- Identical answer for "no such ref" and "wrong phone", so this cannot be
    -- used to discover which phone numbers hold reservations.
    return query select false, 'NOT_FOUND';
    return;
  end if;

  if v_date < v_today then
    return query select false, 'CANNOT_CANCEL_PAST';
    return;
  end if;

  delete from slot_holds where reservation_id = v_id;
  update reservations set cancelled_at = now() where id = v_id;

  return query select true, null::text;
end;
$$;
