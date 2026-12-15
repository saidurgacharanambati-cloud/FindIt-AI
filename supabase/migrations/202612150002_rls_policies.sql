-- FindIt AI: Row Level Security (RLS) Policies & Realtime Setup

create or replace function public.is_admin(check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = check_user_id
      and role = 'admin'
  );
$$;

-- Safe RPC returning ONLY public question text (never expected_answer_hint)
create or replace function public.get_public_verification_question(
  p_item_type text,
  p_item_id uuid
)
returns table (
  id uuid,
  item_type text,
  question_text text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    vq.id,
    vq.item_type,
    vq.question_text,
    vq.created_at
  from public.verification_questions vq
  where vq.item_type = p_item_type
    and (
      (p_item_type = 'lost' and vq.lost_item_id = p_item_id) or
      (p_item_type = 'found' and vq.found_item_id = p_item_id)
    )
  order by vq.created_at desc
  limit 1;
$$;

-- Enable RLS on all exposed tables
alter table public.profiles enable row level security;
alter table public.campus_locations enable row level security;
alter table public.lost_items enable row level security;
alter table public.found_items enable row level security;
alter table public.item_images enable row level security;
alter table public.verification_questions enable row level security;
alter table public.ai_matches enable row level security;
alter table public.ownership_claims enable row level security;
alter table public.verification_responses enable row level security;
alter table public.notifications enable row level security;
alter table public.recovery_records enable row level security;
alter table public.admin_activity_logs enable row level security;

-- Profiles
drop policy if exists "Profiles readable by owner or admin" on public.profiles;
create policy "Profiles readable by owner or admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users can update own profile without role change" on public.profiles;
create policy "Users can update own profile without role change"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (
    (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()))
    or public.is_admin()
  );

-- Campus Locations
drop policy if exists "Campus locations are publicly readable" on public.campus_locations;
create policy "Campus locations are publicly readable"
  on public.campus_locations for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins manage campus locations" on public.campus_locations;
create policy "Admins manage campus locations"
  on public.campus_locations for all
  using (public.is_admin())
  with check (public.is_admin());

-- Lost Items
drop policy if exists "Lost items are publicly readable" on public.lost_items;
create policy "Lost items are publicly readable"
  on public.lost_items for select
  using (true);

drop policy if exists "Authenticated students can report lost items" on public.lost_items;
create policy "Authenticated students can report lost items"
  on public.lost_items for insert
  with check (auth.uid() = reporter_id);

drop policy if exists "Owner or admin can update lost items" on public.lost_items;
create policy "Owner or admin can update lost items"
  on public.lost_items for update
  using (auth.uid() = reporter_id or public.is_admin())
  with check (auth.uid() = reporter_id or public.is_admin());

drop policy if exists "Owner or admin can delete lost items" on public.lost_items;
create policy "Owner or admin can delete lost items"
  on public.lost_items for delete
  using (auth.uid() = reporter_id or public.is_admin());

-- Found Items
drop policy if exists "Found items are publicly readable" on public.found_items;
create policy "Found items are publicly readable"
  on public.found_items for select
  using (true);

drop policy if exists "Authenticated students can report found items" on public.found_items;
create policy "Authenticated students can report found items"
  on public.found_items for insert
  with check (auth.uid() = reporter_id);

drop policy if exists "Owner or admin can update found items" on public.found_items;
create policy "Owner or admin can update found items"
  on public.found_items for update
  using (auth.uid() = reporter_id or public.is_admin())
  with check (auth.uid() = reporter_id or public.is_admin());

drop policy if exists "Owner or admin can delete found items" on public.found_items;
create policy "Owner or admin can delete found items"
  on public.found_items for delete
  using (auth.uid() = reporter_id or public.is_admin());

-- Item Images
drop policy if exists "Item image metadata is readable" on public.item_images;
create policy "Item image metadata is readable"
  on public.item_images for select
  using (true);

drop policy if exists "Uploader can register item images" on public.item_images;
create policy "Uploader can register item images"
  on public.item_images for insert
  with check (auth.uid() = uploader_id);

drop policy if exists "Uploader or admin can delete item images" on public.item_images;
create policy "Uploader or admin can delete item images"
  on public.item_images for delete
  using (auth.uid() = uploader_id or public.is_admin());

-- Verification Questions (strictly private expected_answer_hint)
drop policy if exists "Only creator or admin can read verification questions table" on public.verification_questions;
create policy "Only creator or admin can read verification questions table"
  on public.verification_questions for select
  using (auth.uid() = created_by or public.is_admin());

drop policy if exists "Creator can insert verification questions" on public.verification_questions;
create policy "Creator can insert verification questions"
  on public.verification_questions for insert
  with check (auth.uid() = created_by);

drop policy if exists "Creator or admin can update verification questions" on public.verification_questions;
create policy "Creator or admin can update verification questions"
  on public.verification_questions for update
  using (auth.uid() = created_by or public.is_admin())
  with check (auth.uid() = created_by or public.is_admin());

-- AI Matches
drop policy if exists "Authenticated users can view AI matches" on public.ai_matches;
create policy "Authenticated users can view AI matches"
  on public.ai_matches for select
  using (auth.uid() is not null);

-- Ownership Claims
drop policy if exists "Claims readable by owner, claimant, or admin" on public.ownership_claims;
create policy "Claims readable by owner, claimant, or admin"
  on public.ownership_claims for select
  using (auth.uid() = owner_id or auth.uid() = claimant_id or public.is_admin());

drop policy if exists "Authenticated users can submit claims" on public.ownership_claims;
create policy "Authenticated users can submit claims"
  on public.ownership_claims for insert
  with check (auth.uid() = claimant_id and claimant_id <> owner_id);

drop policy if exists "Item owner or admin can review claims" on public.ownership_claims;
create policy "Item owner or admin can review claims"
  on public.ownership_claims for update
  using (auth.uid() = owner_id or public.is_admin())
  with check (auth.uid() = owner_id or public.is_admin());

-- Verification Responses (private proof visible only to respondent, item owner, or admin)
drop policy if exists "Verification responses visible to claimant, owner, or admin" on public.verification_responses;
create policy "Verification responses visible to claimant, owner, or admin"
  on public.verification_responses for select
  using (
    auth.uid() = respondent_id
    or public.is_admin()
    or exists (
      select 1 from public.ownership_claims c
      where c.id = verification_responses.claim_id
        and c.owner_id = auth.uid()
    )
  );

drop policy if exists "Claimant can submit verification response" on public.verification_responses;
create policy "Claimant can submit verification response"
  on public.verification_responses for insert
  with check (auth.uid() = respondent_id);

-- Notifications
drop policy if exists "Users can read own notifications" on public.notifications;
create policy "Users can read own notifications"
  on public.notifications for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users can mark own notifications read" on public.notifications;
create policy "Users can mark own notifications read"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Recovery Records
drop policy if exists "Recovery records visible to parties or admin" on public.recovery_records;
create policy "Recovery records visible to parties or admin"
  on public.recovery_records for select
  using (auth.uid() = owner_id or auth.uid() = claimant_id or public.is_admin());

drop policy if exists "Owner or admin can record recovery" on public.recovery_records;
create policy "Owner or admin can record recovery"
  on public.recovery_records for insert
  with check (auth.uid() = owner_id or public.is_admin());

-- Admin Activity Logs
drop policy if exists "Only admins can read activity logs" on public.admin_activity_logs;
create policy "Only admins can read activity logs"
  on public.admin_activity_logs for select
  using (public.is_admin());

drop policy if exists "Only admins can write activity logs" on public.admin_activity_logs;
create policy "Only admins can write activity logs"
  on public.admin_activity_logs for insert
  with check (public.is_admin() and auth.uid() = admin_id);

-- Enable Supabase Realtime on notifications for live persistent alerts
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;
