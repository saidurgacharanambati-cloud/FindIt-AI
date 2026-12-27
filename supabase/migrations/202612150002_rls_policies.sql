-- FindIt AI: Row Level Security (RLS) Policies, Integrity Guards & Realtime Setup
-- Safe to run after 202612150001_initial_schema.sql without modifying Migration 1.

-- Non-recursive role lookup helper (avoids recursive RLS evaluation on public.profiles)
create or replace function public.get_user_role(check_user_id uuid default auth.uid())
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = coalesce(auth.uid(), check_user_id)
    and id = check_user_id
  limit 1;
$$;

create or replace function public.is_admin(check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.get_user_role(check_user_id) = 'admin', false);
$$;

-- Helper: checks whether auth.uid() is the reporter of the referenced lost or found item
create or replace function public.owns_item(
  p_item_type text,
  p_lost_item_id uuid,
  p_found_item_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
    p_user_id = coalesce(auth.uid(), p_user_id)
    and (
      (
        p_item_type = 'lost'
        and p_lost_item_id is not null
        and p_found_item_id is null
        and exists (
          select 1 from public.lost_items li
          where li.id = p_lost_item_id
            and li.reporter_id = p_user_id
        )
      )
      or
      (
        p_item_type = 'found'
        and p_found_item_id is not null
        and p_lost_item_id is null
        and exists (
          select 1 from public.found_items fi
          where fi.id = p_found_item_id
            and fi.reporter_id = p_user_id
        )
      )
    )
  );
$$;

-- Helper: validates that an ownership claim targets an open/matched item owned by p_owner_id
create or replace function public.is_valid_claim_target(
  p_item_type text,
  p_lost_item_id uuid,
  p_found_item_id uuid,
  p_owner_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
    (
      p_item_type = 'lost'
      and p_lost_item_id is not null
      and p_found_item_id is null
      and exists (
        select 1 from public.lost_items li
        where li.id = p_lost_item_id
          and li.reporter_id = p_owner_id
          and li.status <> 'resolved'
      )
    )
    or
    (
      p_item_type = 'found'
      and p_found_item_id is not null
      and p_lost_item_id is null
      and exists (
        select 1 from public.found_items fi
        where fi.id = p_found_item_id
          and fi.reporter_id = p_owner_id
          and fi.status <> 'resolved'
      )
    )
  );
$$;

-- Helper: validates that a claimant can submit a verification response for a pending claim
-- and that any referenced question_id belongs to the exact same item (without exposing hints)
create or replace function public.can_submit_verification_response(
  p_claim_id uuid,
  p_question_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.ownership_claims c
    where c.id = p_claim_id
      and c.claimant_id = coalesce(auth.uid(), p_user_id)
      and c.claimant_id = p_user_id
      and c.status = 'pending'
      and (
        p_question_id is null
        or exists (
          select 1
          from public.verification_questions vq
          where vq.id = p_question_id
            and vq.item_type = c.item_type
            and (
              (c.item_type = 'lost' and vq.lost_item_id = c.lost_item_id) or
              (c.item_type = 'found' and vq.found_item_id = c.found_item_id)
            )
        )
      )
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

-- Trigger guard: enforce ownership_claims immutability and valid pending -> approved/rejected transitions
create or replace function public.enforce_claim_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if not public.is_valid_claim_target(new.item_type, new.lost_item_id, new.found_item_id, new.owner_id) then
      raise exception 'Invalid claim target or forged owner_id.';
    end if;
    if new.status <> 'pending' then
      raise exception 'New ownership claims must start in pending status.';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.item_type is distinct from old.item_type
      or new.lost_item_id is distinct from old.lost_item_id
      or new.found_item_id is distinct from old.found_item_id
      or new.owner_id is distinct from old.owner_id
      or new.claimant_id is distinct from old.claimant_id then
      raise exception 'Claim target and participant identities cannot be modified.';
    end if;

    if new.status is distinct from old.status then
      if old.status <> 'pending' or new.status not in ('approved', 'rejected') then
        raise exception 'Invalid ownership claim status transition from % to %.', old.status, new.status;
      end if;
      if new.status = 'approved'
        and not public.is_valid_claim_target(new.item_type, new.lost_item_id, new.found_item_id, new.owner_id) then
        raise exception 'Cannot approve claim: item is already resolved or target is invalid.';
      end if;
      if new.reviewed_by is null then
        raise exception 'Reviewer identity (reviewed_by) is required for status decisions.';
      end if;
      if auth.uid() is not null and new.reviewed_by is distinct from auth.uid() then
        raise exception 'Reviewer identity spoofing is not permitted.';
      end if;
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_claim_integrity on public.ownership_claims;
create trigger trg_enforce_claim_integrity
  before insert or update on public.ownership_claims
  for each row execute function public.enforce_claim_integrity();

-- Enforce at most one approved claim and one recovery record per lost or found item
create unique index if not exists idx_unique_approved_claim_per_lost_item
  on public.ownership_claims(lost_item_id)
  where status = 'approved' and lost_item_id is not null;

create unique index if not exists idx_unique_approved_claim_per_found_item
  on public.ownership_claims(found_item_id)
  where status = 'approved' and found_item_id is not null;

create unique index if not exists idx_unique_recovery_per_lost_item
  on public.recovery_records(lost_item_id)
  where lost_item_id is not null;

create unique index if not exists idx_unique_recovery_per_found_item
  on public.recovery_records(found_item_id)
  where found_item_id is not null;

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

-- Profiles (uses non-recursive public.get_user_role; authenticated only)
drop policy if exists "Profiles readable by owner or admin" on public.profiles;
create policy "Profiles readable by owner or admin"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users can update own profile without role change" on public.profiles;
create policy "Users can update own profile without role change"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id or public.is_admin())
  with check (
    (auth.uid() = id and role = public.get_user_role(auth.uid()))
    or public.is_admin()
  );

-- Campus Locations (role-separated so anon never evaluates public.is_admin())
drop policy if exists "Campus locations are publicly readable" on public.campus_locations;
drop policy if exists "Anon can read active campus locations" on public.campus_locations;
create policy "Anon can read active campus locations"
  on public.campus_locations for select
  to anon
  using (is_active = true);

drop policy if exists "Authenticated can read active campus locations or admin all" on public.campus_locations;
create policy "Authenticated can read active campus locations or admin all"
  on public.campus_locations for select
  to authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "Admins manage campus locations" on public.campus_locations;
create policy "Admins manage campus locations"
  on public.campus_locations for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Lost Items (anon/authenticated read uses pure boolean without admin function calls)
drop policy if exists "Lost items are publicly readable" on public.lost_items;
create policy "Lost items are publicly readable"
  on public.lost_items for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated students can report lost items" on public.lost_items;
create policy "Authenticated students can report lost items"
  on public.lost_items for insert
  to authenticated
  with check (auth.uid() = reporter_id);

drop policy if exists "Owner or admin can update lost items" on public.lost_items;
create policy "Owner or admin can update lost items"
  on public.lost_items for update
  to authenticated
  using (auth.uid() = reporter_id or public.is_admin())
  with check (auth.uid() = reporter_id or public.is_admin());

drop policy if exists "Owner or admin can delete lost items" on public.lost_items;
create policy "Owner or admin can delete lost items"
  on public.lost_items for delete
  to authenticated
  using (auth.uid() = reporter_id or public.is_admin());

-- Found Items (anon/authenticated read uses pure boolean without admin function calls)
drop policy if exists "Found items are publicly readable" on public.found_items;
create policy "Found items are publicly readable"
  on public.found_items for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated students can report found items" on public.found_items;
create policy "Authenticated students can report found items"
  on public.found_items for insert
  to authenticated
  with check (auth.uid() = reporter_id);

drop policy if exists "Owner or admin can update found items" on public.found_items;
create policy "Owner or admin can update found items"
  on public.found_items for update
  to authenticated
  using (auth.uid() = reporter_id or public.is_admin())
  with check (auth.uid() = reporter_id or public.is_admin());

drop policy if exists "Owner or admin can delete found items" on public.found_items;
create policy "Owner or admin can delete found items"
  on public.found_items for delete
  to authenticated
  using (auth.uid() = reporter_id or public.is_admin());

-- Item Images (anon/authenticated read uses pure boolean; writes require item ownership)
drop policy if exists "Item image metadata is readable" on public.item_images;
create policy "Item image metadata is readable"
  on public.item_images for select
  to anon, authenticated
  using (true);

drop policy if exists "Uploader can register item images" on public.item_images;
create policy "Uploader can register item images"
  on public.item_images for insert
  to authenticated
  with check (
    (
      auth.uid() = uploader_id
      and bucket_name = 'item-images'
      and storage_path like (auth.uid()::text || '/' || item_type || '/%')
      and public.owns_item(item_type, lost_item_id, found_item_id, auth.uid())
    )
    or public.is_admin()
  );

drop policy if exists "Uploader or admin can delete item images" on public.item_images;
create policy "Uploader or admin can delete item images"
  on public.item_images for delete
  to authenticated
  using (
    (
      auth.uid() = uploader_id
      and public.owns_item(item_type, lost_item_id, found_item_id, auth.uid())
    )
    or public.is_admin()
  );

-- Verification Questions (only associated item reporter or admin; authenticated only)
drop policy if exists "Only creator or admin can read verification questions table" on public.verification_questions;
create policy "Only creator or admin can read verification questions table"
  on public.verification_questions for select
  to authenticated
  using (
    (
      auth.uid() = created_by
      and public.owns_item(item_type, lost_item_id, found_item_id, auth.uid())
    )
    or public.is_admin()
  );

drop policy if exists "Creator can insert verification questions" on public.verification_questions;
create policy "Creator can insert verification questions"
  on public.verification_questions for insert
  to authenticated
  with check (
    (
      auth.uid() = created_by
      and public.owns_item(item_type, lost_item_id, found_item_id, auth.uid())
    )
    or public.is_admin()
  );

drop policy if exists "Creator or admin can update verification questions" on public.verification_questions;
create policy "Creator or admin can update verification questions"
  on public.verification_questions for update
  to authenticated
  using (
    (
      auth.uid() = created_by
      and public.owns_item(item_type, lost_item_id, found_item_id, auth.uid())
    )
    or public.is_admin()
  )
  with check (
    (
      auth.uid() = created_by
      and public.owns_item(item_type, lost_item_id, found_item_id, auth.uid())
    )
    or public.is_admin()
  );

drop policy if exists "Creator or admin can delete verification questions" on public.verification_questions;
create policy "Creator or admin can delete verification questions"
  on public.verification_questions for delete
  to authenticated
  using (
    (
      auth.uid() = created_by
      and public.owns_item(item_type, lost_item_id, found_item_id, auth.uid())
    )
    or public.is_admin()
  );

-- AI Matches (restricted to associated lost/found item reporters or admins; authenticated only)
drop policy if exists "Authenticated users can view AI matches" on public.ai_matches;
drop policy if exists "AI matches visible to associated reporters or admin" on public.ai_matches;
create policy "AI matches visible to associated reporters or admin"
  on public.ai_matches for select
  to authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.lost_items li
      where li.id = ai_matches.lost_item_id
        and li.reporter_id = auth.uid()
    )
    or exists (
      select 1
      from public.found_items fi
      where fi.id = ai_matches.found_item_id
        and fi.reporter_id = auth.uid()
    )
  );

-- Ownership Claims (authenticated only)
drop policy if exists "Claims readable by owner, claimant, or admin" on public.ownership_claims;
create policy "Claims readable by owner, claimant, or admin"
  on public.ownership_claims for select
  to authenticated
  using (auth.uid() = owner_id or auth.uid() = claimant_id or public.is_admin());

drop policy if exists "Authenticated users can submit claims" on public.ownership_claims;
create policy "Authenticated users can submit claims"
  on public.ownership_claims for insert
  to authenticated
  with check (
    auth.uid() = claimant_id
    and claimant_id <> owner_id
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and ai_assessment is null
    and public.is_valid_claim_target(item_type, lost_item_id, found_item_id, owner_id)
  );

drop policy if exists "Item owner or admin can review claims" on public.ownership_claims;
create policy "Item owner or admin can review claims"
  on public.ownership_claims for update
  to authenticated
  using (
    (auth.uid() = owner_id or public.is_admin())
    and status = 'pending'
  )
  with check (
    (auth.uid() = owner_id or public.is_admin())
    and status in ('approved', 'rejected')
    and reviewed_by = auth.uid()
    and reviewed_at is not null
  );

-- Verification Responses (authenticated only)
drop policy if exists "Verification responses visible to claimant, owner, or admin" on public.verification_responses;
create policy "Verification responses visible to claimant, owner, or admin"
  on public.verification_responses for select
  to authenticated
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
  to authenticated
  with check (
    auth.uid() = respondent_id
    and public.can_submit_verification_response(claim_id, question_id, auth.uid())
  );

-- Notifications (authenticated only)
drop policy if exists "Users can read own notifications" on public.notifications;
create policy "Users can read own notifications"
  on public.notifications for select
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users can mark own notifications read" on public.notifications;
create policy "Users can mark own notifications read"
  on public.notifications for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Recovery Records (authenticated only)
drop policy if exists "Recovery records visible to parties or admin" on public.recovery_records;
create policy "Recovery records visible to parties or admin"
  on public.recovery_records for select
  to authenticated
  using (auth.uid() = owner_id or auth.uid() = claimant_id or public.is_admin());

drop policy if exists "Owner or admin can record recovery" on public.recovery_records;
create policy "Owner or admin can record recovery"
  on public.recovery_records for insert
  to authenticated
  with check (
    (auth.uid() = owner_id or public.is_admin())
    and verified_by = auth.uid()
    and exists (
      select 1
      from public.ownership_claims c
      where c.id = recovery_records.claim_id
        and c.status = 'approved'
        and c.owner_id = recovery_records.owner_id
        and c.claimant_id = recovery_records.claimant_id
        and c.item_type = recovery_records.item_type
        and c.lost_item_id is not distinct from recovery_records.lost_item_id
        and c.found_item_id is not distinct from recovery_records.found_item_id
    )
  );

-- Admin Activity Logs (authenticated only)
drop policy if exists "Only admins can read activity logs" on public.admin_activity_logs;
create policy "Only admins can read activity logs"
  on public.admin_activity_logs for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Only admins can write activity logs" on public.admin_activity_logs;
create policy "Only admins can write activity logs"
  on public.admin_activity_logs for insert
  to authenticated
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
