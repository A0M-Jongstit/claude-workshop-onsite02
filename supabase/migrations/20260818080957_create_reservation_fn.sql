-- Creating a reservation must be atomic: the reservation row and its slot
-- holds either all land or none do. supabase-js has no transactions, so the
-- whole write lives in one database function.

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
  -- Full Day expands to the three atomic slots.
  v_slots := case p_slot
    when 'fullday' then array['morning', 'afternoon', 'evening']
    else array[p_slot]
  end;

  if p_date < v_today then
    return query select false, 'SLOT_IN_PAST', null::text;
    return;
  end if;

  -- An atomic slot that has already started today cannot be booked.
  -- Slot start hours: morning 8, afternoon 12, evening 16.
  if p_date = v_today and (
       (p_slot = 'morning'   and v_hour >= 8)  or
       (p_slot = 'afternoon' and v_hour >= 12) or
       (p_slot = 'evening'   and v_hour >= 16) or
       (p_slot = 'fullday'   and v_hour >= 8)
     ) then
    return query select false, 'SLOT_IN_PAST', null::text;
    return;
  end if;

  if p_date > v_today + p_max_advance_days then
    return query select false, 'DATE_TOO_FAR', null::text;
    return;
  end if;

  if not exists (select 1 from spots s where s.id = p_spot_id and s.is_active) then
    return query select false, 'SPOT_UNAVAILABLE', null::text;
    return;
  end if;

  -- This sub-block is what makes the two inserts atomic: an exception rolls
  -- back everything inside it, so a taken slot cannot leave an orphan
  -- reservation row behind.
  begin
    insert into reservations (spot_id, date, requested_slot, name, phone)
    values (p_spot_id, p_date, p_slot, p_name, p_phone)
    returning reservations.ref into v_ref;

    insert into slot_holds (reservation_id, spot_id, date, slot)
    select r.id, p_spot_id, p_date, s
    from reservations r, unnest(v_slots) as s
    where r.ref = v_ref;
  exception when unique_violation then
    -- Which constraint failed decides the error code. Never parse messages.
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'one_reservation_per_phone_per_day' then
      return query select false, 'DAILY_LIMIT_REACHED', null::text;
      return;
    else
      return query select false, 'SLOT_TAKEN', null::text;
      return;
    end if;
  end;

  return query select true, null::text, v_ref;
end;
$$;
