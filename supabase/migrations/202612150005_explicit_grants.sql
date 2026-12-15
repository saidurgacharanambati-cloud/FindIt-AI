-- FindIt AI: Explicit Least-Privilege PostgreSQL GRANTs & REVOKEs
-- Required when Supabase "Grant API access to new tables automatically" is disabled.
-- All tables retain Row Level Security (RLS) enabled from 202612150002_rls_policies.sql.

-- 1. Schema privileges
revoke create on schema public from public;
grant usage on schema public to anon, authenticated, service_role;

-- 2. Revoke default PUBLIC permissions on all tables and functions in public
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.prevent_role_self_escalation() from public, anon, authenticated;
revoke all on function public.is_admin(uuid) from public, anon, authenticated;
revoke all on function public.get_public_verification_question(text, uuid) from public, anon, authenticated;

-- 3. Explicit function execution permissions
grant execute on function public.is_admin(uuid) to authenticated, service_role;
grant execute on function public.get_public_verification_question(text, uuid) to anon, authenticated, service_role;

-- 4. Service role privileges for backend Express API (SUPABASE_SECRET_KEY)
grant select, insert, update, delete on table
  public.profiles,
  public.campus_locations,
  public.lost_items,
  public.found_items,
  public.item_images,
  public.verification_questions,
  public.ai_matches,
  public.ownership_claims,
  public.verification_responses,
  public.notifications,
  public.recovery_records,
  public.admin_activity_logs
to service_role;

grant usage, select on all sequences in schema public to service_role;

-- 5. Anon (public unauthenticated) permissions: strictly public read-only catalog data
grant select on table public.campus_locations to anon;
grant select on table public.lost_items to anon;
grant select on table public.found_items to anon;
grant select (id, item_type, lost_item_id, found_item_id, is_primary, created_at)
  on table public.item_images to anon;

-- 6. Authenticated (signed-in students and admins) least-privilege permissions
-- Profiles: RLS limits SELECT/UPDATE to own row or admin; column-level UPDATE prevents role/email tampering
grant select (id, email, full_name, avatar_url, role, created_at, updated_at)
  on table public.profiles to authenticated;
grant update (full_name, avatar_url)
  on table public.profiles to authenticated;

-- Campus locations: readable by all authenticated users; RLS limits writes to admins
grant select, insert, update, delete on table public.campus_locations to authenticated;

-- Lost & found items: RLS enforces reporter_id = auth.uid() on insert, owner/admin on update/delete
grant select, insert, update, delete on table public.lost_items to authenticated;
grant select, insert, update, delete on table public.found_items to authenticated;

-- Item images: RLS enforces uploader_id = auth.uid() on insert and owner/admin on delete
grant select (id, item_type, lost_item_id, found_item_id, is_primary, created_at)
  on table public.item_images to authenticated;
grant insert, delete on table public.item_images to authenticated;

-- Verification questions: NEVER grant SELECT on expected_answer_hint to anon or authenticated
grant select (id, item_type, lost_item_id, found_item_id, question_text, created_by, created_at)
  on table public.verification_questions to authenticated;
grant insert on table public.verification_questions to authenticated;
grant update (question_text, expected_answer_hint) on table public.verification_questions to authenticated;

-- AI matches: read-only for authenticated users; writes are backend service_role only
grant select on table public.ai_matches to authenticated;

-- Ownership claims: RLS limits visibility to owner/claimant/admin and updates to owner/admin
grant select on table public.ownership_claims to authenticated;
grant insert (item_type, lost_item_id, found_item_id, owner_id, claimant_id, message)
  on table public.ownership_claims to authenticated;
grant update (status, reviewer_note, reviewed_by, reviewed_at)
  on table public.ownership_claims to authenticated;

-- Verification responses: RLS limits SELECT to respondent, claim owner, or admin
grant select, insert on table public.verification_responses to authenticated;

-- Notifications (Supabase Realtime): RLS limits SELECT/UPDATE to user_id = auth.uid(); column UPDATE only on read
grant select on table public.notifications to authenticated;
grant update (read) on table public.notifications to authenticated;

-- Recovery records: RLS limits SELECT to parties/admin and INSERT to owner/admin
grant select, insert on table public.recovery_records to authenticated;

-- Admin activity logs: RLS limits SELECT/INSERT strictly to is_admin()
grant select, insert on table public.admin_activity_logs to authenticated;
