-- FindIt AI: Incremental Migration for GPS Capture Metadata & Separate Recovery Locations
-- Does NOT modify any of the six previously applied migrations (202612150001 - 202612270001).
-- Reuses existing latitude/longitude columns on lost_items and found_items.
-- Review and apply manually in Supabase SQL Editor after approval.

-- 1. Extend lost_items with GPS capture metadata & description
alter table public.lost_items
  add column if not exists location_accuracy numeric(8,2),
  add column if not exists location_captured_at timestamptz,
  add column if not exists location_source text not null default 'manual',
  add column if not exists location_description text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_lost_items_accuracy_non_negative'
  ) then
    alter table public.lost_items
      add constraint chk_lost_items_accuracy_non_negative check (
        location_accuracy is null or location_accuracy >= 0
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_lost_items_location_source'
  ) then
    alter table public.lost_items
      add constraint chk_lost_items_location_source check (
        location_source in ('gps', 'manual', 'zone', 'unknown')
      );
  end if;
end;
$$;

-- 2. Extend found_items with GPS capture metadata & separate authorized recovery location
-- Note: Original found latitude/longitude remain fixed; recovery_* tracks where the item is held.
alter table public.found_items
  add column if not exists location_accuracy numeric(8,2),
  add column if not exists location_captured_at timestamptz,
  add column if not exists location_source text not null default 'manual',
  add column if not exists location_description text not null default '',
  add column if not exists recovery_latitude numeric(9,6),
  add column if not exists recovery_longitude numeric(9,6),
  add column if not exists recovery_location_description text not null default '',
  add column if not exists recovery_location_status text not null default 'at_found_location',
  add column if not exists recovery_location_updated_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_found_items_accuracy_non_negative'
  ) then
    alter table public.found_items
      add constraint chk_found_items_accuracy_non_negative check (
        location_accuracy is null or location_accuracy >= 0
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_found_items_location_source'
  ) then
    alter table public.found_items
      add constraint chk_found_items_location_source check (
        location_source in ('gps', 'manual', 'zone', 'unknown')
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_found_items_recovery_geo_range'
  ) then
    alter table public.found_items
      add constraint chk_found_items_recovery_geo_range check (
        (recovery_latitude is null or (recovery_latitude >= -90 and recovery_latitude <= 90))
        and (recovery_longitude is null or (recovery_longitude >= -180 and recovery_longitude <= 180))
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_found_items_recovery_geo_pair'
  ) then
    alter table public.found_items
      add constraint chk_found_items_recovery_geo_pair check (
        (recovery_latitude is null and recovery_longitude is null)
        or (recovery_latitude is not null and recovery_longitude is not null)
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_found_items_recovery_status'
  ) then
    alter table public.found_items
      add constraint chk_found_items_recovery_status check (
        recovery_location_status in ('at_found_location', 'moved_to_safe_location', 'handed_over')
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_found_items_moved_requires_location'
  ) then
    alter table public.found_items
      add constraint chk_found_items_moved_requires_location check (
        recovery_location_status <> 'moved_to_safe_location'
        or (recovery_latitude is not null and recovery_longitude is not null)
        or char_length(trim(recovery_location_description)) > 0
      );
  end if;
end;
$$;

-- 3. Database-level immutability & authorization trigger for direct SQL/PostgREST updates on found_items
create or replace function public.protect_found_item_locations()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if old.latitude is not null
      and old.longitude is not null
      and (
        new.latitude is distinct from old.latitude
        or new.longitude is distinct from old.longitude
        or new.location_accuracy is distinct from old.location_accuracy
        or new.location_captured_at is distinct from old.location_captured_at
        or new.location_source is distinct from old.location_source
      ) then
      raise exception 'Original found-item coordinates are fixed after submission and cannot be modified by non-administrators.';
    end if;

    if (
      new.recovery_latitude is distinct from old.recovery_latitude
      or new.recovery_longitude is distinct from old.recovery_longitude
      or new.recovery_location_description is distinct from old.recovery_location_description
      or new.recovery_location_status is distinct from old.recovery_location_status
      or new.recovery_location_updated_at is distinct from old.recovery_location_updated_at
    ) and auth.uid() is distinct from old.reporter_id then
      raise exception 'Only the found-item reporter or an administrator can update recovery locations.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_found_item_locations on public.found_items;
create trigger trg_protect_found_item_locations
  before update on public.found_items
  for each row execute function public.protect_found_item_locations();

revoke all on function public.protect_found_item_locations() from public, anon, authenticated;

-- 4. Explicit Defense-in-Depth Column Revocations (No anon, authenticated, or PUBLIC privileges)
-- Precise coordinates, GPS capture metadata, and recovery coordinates are accessed exclusively
-- through the Express backend (service_role), which enforces reporter, admin, and approved-claimant rules.
revoke all (
  latitude,
  longitude,
  location_accuracy,
  location_captured_at,
  location_source,
  location_description
) on table public.lost_items from public, anon, authenticated;

revoke all (
  latitude,
  longitude,
  location_accuracy,
  location_captured_at,
  location_source,
  location_description,
  recovery_latitude,
  recovery_longitude,
  recovery_location_description,
  recovery_location_status,
  recovery_location_updated_at
) on table public.found_items from public, anon, authenticated;
