-- FindIt AI: Additive Migration for Real Geographical Campus Map & Extended User Profiles
-- Does NOT modify previously applied migrations (202612150001 - 202612150005).
-- Preserves all existing records, identifiers, relationships, and RLS policies.
-- Review and apply in Supabase SQL Editor only after approval.

-- 1. Extend campus_locations with optional geographical coordinates and verification metadata.
-- Note: Migration 202612150005 already grants table-level SELECT on public.campus_locations to anon,
-- SELECT/INSERT/UPDATE/DELETE to authenticated (bounded by RLS), and full privileges to service_role.
-- In PostgreSQL, table-level grants cover newly added columns automatically, so no redundant GRANT is needed.
alter table public.campus_locations
  add column if not exists latitude numeric(9,6),
  add column if not exists longitude numeric(9,6),
  add column if not exists is_verified_coordinate boolean not null default false,
  add column if not exists google_maps_query text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_campus_locations_geo_range'
  ) then
    alter table public.campus_locations
      add constraint chk_campus_locations_geo_range check (
        (latitude is null or (latitude >= -90 and latitude <= 90))
        and (longitude is null or (longitude >= -180 and longitude <= 180))
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_campus_locations_geo_pair'
  ) then
    alter table public.campus_locations
      add constraint chk_campus_locations_geo_pair check (
        (latitude is null and longitude is null)
        or (latitude is not null and longitude is not null)
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_campus_locations_verified_requires_coords'
  ) then
    alter table public.campus_locations
      add constraint chk_campus_locations_verified_requires_coords check (
        not is_verified_coordinate
        or (latitude is not null and longitude is not null)
      );
  end if;
end;
$$;

-- 2. Extend lost_items and found_items with optional geographical coordinates (keeps schematic coord_x/coord_y intact).
-- Note: Because the upgraded application enforces authentication for internal discovery/map routes and routes
-- all item reads/writes through the Express backend (service_role), neither anon nor authenticated receives
-- direct Data API column grants on precise report latitude/longitude columns.
alter table public.lost_items
  add column if not exists latitude numeric(9,6),
  add column if not exists longitude numeric(9,6);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_lost_items_geo_range'
  ) then
    alter table public.lost_items
      add constraint chk_lost_items_geo_range check (
        (latitude is null or (latitude >= -90 and latitude <= 90))
        and (longitude is null or (longitude >= -180 and longitude <= 180))
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_lost_items_geo_pair'
  ) then
    alter table public.lost_items
      add constraint chk_lost_items_geo_pair check (
        (latitude is null and longitude is null)
        or (latitude is not null and longitude is not null)
      );
  end if;
end;
$$;

alter table public.found_items
  add column if not exists latitude numeric(9,6),
  add column if not exists longitude numeric(9,6);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_found_items_geo_range'
  ) then
    alter table public.found_items
      add constraint chk_found_items_geo_range check (
        (latitude is null or (latitude >= -90 and latitude <= 90))
        and (longitude is null or (longitude >= -180 and longitude <= 180))
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'chk_found_items_geo_pair'
  ) then
    alter table public.found_items
      add constraint chk_found_items_geo_pair check (
        (latitude is null and longitude is null)
        or (latitude is not null and longitude is not null)
      );
  end if;
end;
$$;

-- 3. Extend profiles with optional student metadata & strictly validated Boolean notification preferences.
-- Role, id, and email remain protected against client self-modification.
alter table public.profiles
  add column if not exists college_name text not null default '',
  add column if not exists department text not null default '',
  add column if not exists year_of_study text not null default '',
  add column if not exists notification_preferences jsonb not null
    default '{"aiMatches":true,"claimUpdates":true,"recoveryUpdates":true}'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_profiles_notification_preferences_valid'
  ) then
    alter table public.profiles
      add constraint chk_profiles_notification_preferences_valid check (
        jsonb_typeof(notification_preferences) = 'object'
        and (notification_preferences - array['aiMatches', 'claimUpdates', 'recoveryUpdates']) = '{}'::jsonb
        and notification_preferences ?& array['aiMatches', 'claimUpdates', 'recoveryUpdates']
        and jsonb_typeof(notification_preferences->'aiMatches') = 'boolean'
        and jsonb_typeof(notification_preferences->'claimUpdates') = 'boolean'
        and jsonb_typeof(notification_preferences->'recoveryUpdates') = 'boolean'
      );
  end if;
end;
$$;

-- 4. Explicit least-privilege column grants matching 202612150005_explicit_grants.sql
-- Only non-sensitive student profile columns are granted to authenticated (under owner/admin RLS).
grant select (college_name, department, year_of_study, notification_preferences)
  on table public.profiles to authenticated;
grant update (college_name, department, year_of_study, notification_preferences)
  on table public.profiles to authenticated;
