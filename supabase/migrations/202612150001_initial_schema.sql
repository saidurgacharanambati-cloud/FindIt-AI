-- FindIt AI: Initial PostgreSQL Schema for Supabase
-- Run inside Supabase SQL Editor or via `supabase db push`

create extension if not exists pgcrypto;

-- 1. User Profiles (synced with auth.users; role cannot be self-escalated)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default 'Campus User',
  avatar_url text not null default '',
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);

-- 2. Campus Locations (used by custom interactive campus map)
create table if not exists public.campus_locations (
  id uuid primary key default gen_random_uuid(),
  short_code text not null unique,
  name text not null unique,
  description text not null default '',
  grid_x numeric(5,2) not null check (grid_x >= 0 and grid_x <= 100),
  grid_y numeric(5,2) not null check (grid_y >= 0 and grid_y <= 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Lost Item Reports
create table if not exists public.lost_items (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  location_id uuid references public.campus_locations(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text not null check (char_length(trim(description)) between 1 and 2000),
  category text not null check (
    category in (
      'Electronics',
      'ID & Cards',
      'Keys',
      'Bags & Wallets',
      'Books & Notes',
      'Accessories',
      'Clothing',
      'Other'
    )
  ),
  color text not null default '',
  brand text not null default '',
  tags text[] not null default '{}',
  building text not null default '',
  location_name text not null default '',
  coord_x numeric(5,2) check (coord_x is null or (coord_x >= 0 and coord_x <= 100)),
  coord_y numeric(5,2) check (coord_y is null or (coord_y >= 0 and coord_y <= 100)),
  event_date date not null default current_date,
  status text not null default 'open' check (status in ('open', 'matched', 'resolved')),
  ai_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lost_items_status_created on public.lost_items(status, created_at desc);
create index if not exists idx_lost_items_reporter on public.lost_items(reporter_id);
create index if not exists idx_lost_items_category on public.lost_items(category);
create index if not exists idx_lost_items_location on public.lost_items(location_id);
create index if not exists idx_lost_items_tags_gin on public.lost_items using gin(tags);

-- 4. Found Item Reports
create table if not exists public.found_items (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  location_id uuid references public.campus_locations(id) on delete set null,
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text not null check (char_length(trim(description)) between 1 and 2000),
  category text not null check (
    category in (
      'Electronics',
      'ID & Cards',
      'Keys',
      'Bags & Wallets',
      'Books & Notes',
      'Accessories',
      'Clothing',
      'Other'
    )
  ),
  color text not null default '',
  brand text not null default '',
  tags text[] not null default '{}',
  building text not null default '',
  location_name text not null default '',
  coord_x numeric(5,2) check (coord_x is null or (coord_x >= 0 and coord_x <= 100)),
  coord_y numeric(5,2) check (coord_y is null or (coord_y >= 0 and coord_y <= 100)),
  event_date date not null default current_date,
  status text not null default 'open' check (status in ('open', 'matched', 'resolved')),
  ai_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_found_items_status_created on public.found_items(status, created_at desc);
create index if not exists idx_found_items_reporter on public.found_items(reporter_id);
create index if not exists idx_found_items_category on public.found_items(category);
create index if not exists idx_found_items_location on public.found_items(location_id);
create index if not exists idx_found_items_tags_gin on public.found_items using gin(tags);

-- 5. Item Images (references private Supabase Storage objects)
create table if not exists public.item_images (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('lost', 'found')),
  lost_item_id uuid references public.lost_items(id) on delete cascade,
  found_item_id uuid references public.found_items(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  bucket_name text not null default 'item-images',
  storage_path text not null unique,
  mime_type text not null,
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 5242880),
  is_primary boolean not null default true,
  created_at timestamptz not null default now(),
  constraint chk_item_images_target check (
    (item_type = 'lost' and lost_item_id is not null and found_item_id is null) or
    (item_type = 'found' and found_item_id is not null and lost_item_id is null)
  )
);

create index if not exists idx_item_images_lost on public.item_images(lost_item_id) where lost_item_id is not null;
create index if not exists idx_item_images_found on public.item_images(found_item_id) where found_item_id is not null;

-- 6. Verification Questions (private hints protected from unauthorized users)
create table if not exists public.verification_questions (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('lost', 'found')),
  lost_item_id uuid references public.lost_items(id) on delete cascade,
  found_item_id uuid references public.found_items(id) on delete cascade,
  question_text text not null check (char_length(trim(question_text)) between 1 and 300),
  expected_answer_hint text not null default '',
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint chk_verification_questions_target check (
    (item_type = 'lost' and lost_item_id is not null and found_item_id is null) or
    (item_type = 'found' and found_item_id is not null and lost_item_id is null)
  )
);

create index if not exists idx_verification_questions_lost on public.verification_questions(lost_item_id) where lost_item_id is not null;
create index if not exists idx_verification_questions_found on public.verification_questions(found_item_id) where found_item_id is not null;

-- 7. AI-Generated Matches
create table if not exists public.ai_matches (
  id uuid primary key default gen_random_uuid(),
  lost_item_id uuid not null references public.lost_items(id) on delete cascade,
  found_item_id uuid not null references public.found_items(id) on delete cascade,
  match_score integer not null check (match_score >= 0 and match_score <= 100),
  confidence text not null check (confidence in ('high', 'medium', 'low')),
  reason text not null,
  match_source text not null default 'gemini' check (match_source in ('gemini', 'heuristic')),
  created_at timestamptz not null default now(),
  unique (lost_item_id, found_item_id)
);

create index if not exists idx_ai_matches_lost on public.ai_matches(lost_item_id, match_score desc);
create index if not exists idx_ai_matches_found on public.ai_matches(found_item_id, match_score desc);

-- 8. Ownership Claims (AI never auto-approves; requires human/owner review)
create table if not exists public.ownership_claims (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('lost', 'found')),
  lost_item_id uuid references public.lost_items(id) on delete cascade,
  found_item_id uuid references public.found_items(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  claimant_id uuid not null references public.profiles(id) on delete cascade,
  message text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  ai_assessment jsonb,
  reviewer_note text not null default '',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_claim_not_self check (claimant_id <> owner_id),
  constraint chk_ownership_claims_target check (
    (item_type = 'lost' and lost_item_id is not null and found_item_id is null) or
    (item_type = 'found' and found_item_id is not null and lost_item_id is null)
  )
);

create index if not exists idx_claims_owner on public.ownership_claims(owner_id, created_at desc);
create index if not exists idx_claims_claimant on public.ownership_claims(claimant_id, created_at desc);
create index if not exists idx_claims_status on public.ownership_claims(status);

-- 9. Verification Responses (private claimant proof linked to an ownership claim)
create table if not exists public.verification_responses (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references public.ownership_claims(id) on delete cascade,
  question_id uuid references public.verification_questions(id) on delete set null,
  respondent_id uuid not null references public.profiles(id) on delete cascade,
  answer_text text not null check (char_length(trim(answer_text)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists idx_verification_responses_claim on public.verification_responses(claim_id);

-- 10. Persistent In-App & Realtime Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  type text not null default 'info',
  item_id uuid,
  item_type text check (item_type in ('lost', 'found') or item_type is null),
  claim_id uuid references public.ownership_claims(id) on delete set null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created on public.notifications(user_id, created_at desc);

-- 11. Recovery & Handover Records
create table if not exists public.recovery_records (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null unique references public.ownership_claims(id) on delete cascade,
  item_type text not null check (item_type in ('lost', 'found')),
  lost_item_id uuid references public.lost_items(id) on delete set null,
  found_item_id uuid references public.found_items(id) on delete set null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  claimant_id uuid not null references public.profiles(id) on delete cascade,
  handover_notes text not null default '',
  verified_by uuid references public.profiles(id) on delete set null,
  recovered_at timestamptz not null default now()
);

create index if not exists idx_recovery_records_owner on public.recovery_records(owner_id);
create index if not exists idx_recovery_records_claimant on public.recovery_records(claimant_id);

-- 12. Administrator Activity Logs
create table if not exists public.admin_activity_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id) on delete cascade,
  action text not null,
  target_table text not null,
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_logs_created on public.admin_activity_logs(created_at desc);

-- Updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_lost_items_updated_at on public.lost_items;
create trigger trg_lost_items_updated_at
  before update on public.lost_items
  for each row execute function public.set_updated_at();

drop trigger if exists trg_found_items_updated_at on public.found_items;
create trigger trg_found_items_updated_at
  before update on public.found_items
  for each row execute function public.set_updated_at();

drop trigger if exists trg_ownership_claims_updated_at on public.ownership_claims;
create trigger trg_ownership_claims_updated_at
  before update on public.ownership_claims
  for each row execute function public.set_updated_at();

-- Automatically provision a student profile on auth.users signup (never self-assigned admin)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name',
      split_part(coalesce(new.email, 'Campus User'), '@', 1)
    ),
    coalesce(new.raw_user_meta_data->>'avatar_url', ''),
    'student'
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
        avatar_url = coalesce(nullif(excluded.avatar_url, ''), public.profiles.avatar_url);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent users from escalating their own role via client updates
create or replace function public.prevent_role_self_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_role text;
begin
  if new.role is distinct from old.role then
    if auth.uid() is not null then
      select role into caller_role from public.profiles where id = auth.uid();
      if caller_role is distinct from 'admin' then
        raise exception 'Only administrators can modify user roles.';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_self_escalation on public.profiles;
create trigger trg_prevent_role_self_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_self_escalation();
