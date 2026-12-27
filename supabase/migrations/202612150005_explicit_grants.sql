-- FindIt AI: Explicit Least-Privilege PostgreSQL GRANTs & REVOKEs
-- Required when Supabase "Grant API access to new tables automatically" is disabled.
-- Scoped explicitly to FindIt AI application objects without altering unrelated public objects.
-- Sensitive claim, verification, image-registration, AI match, recovery, and admin log writes
-- are restricted to backend service_role only; all client-visible tables enforce RLS.

-- 1. Schema privileges
grant usage on schema public to anon, authenticated, service_role;

-- 2. Revoke any default/broad privileges explicitly on FindIt AI application tables & functions
revoke all on table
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
from public, anon, authenticated;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.prevent_role_self_escalation() from public, anon, authenticated;
revoke all on function public.get_user_role(uuid) from public, anon, authenticated;
revoke all on function public.is_admin(uuid) from public, anon, authenticated;
revoke all on function public.owns_item(text, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.is_valid_claim_target(text, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.can_submit_verification_response(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.enforce_claim_integrity() from public, anon, authenticated;
revoke all on function public.get_public_verification_question(text, uuid) from public, anon, authenticated;

-- 3. Explicit function execution permissions (needed by RLS policy evaluation for authenticated)
grant execute on function public.is_admin(uuid) to authenticated, service_role;
grant execute on function public.get_user_role(uuid) to authenticated, service_role;
grant execute on function public.owns_item(text, uuid, uuid, uuid) to authenticated, service_role;
grant execute on function public.is_valid_claim_target(text, uuid, uuid, uuid) to authenticated, service_role;
grant execute on function public.can_submit_verification_response(uuid, uuid, uuid) to authenticated, service_role;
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

-- 5. Anon (public unauthenticated) permissions: strictly public catalog columns (excludes ai_metadata & storage_path)
grant select on table public.campus_locations to anon;
grant select (
  id, reporter_id, location_id, title, description, category, color, brand,
  tags, building, location_name, coord_x, coord_y, event_date, status,
  created_at, updated_at
) on table public.lost_items to anon;
grant select (
  id, reporter_id, location_id, title, description, category, color, brand,
  tags, building, location_name, coord_x, coord_y, event_date, status,
  created_at, updated_at
) on table public.found_items to anon;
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

-- Lost & found items: excludes ai_metadata from client SELECT/INSERT/UPDATE; RLS enforces reporter ownership
grant select (
  id, reporter_id, location_id, title, description, category, color, brand,
  tags, building, location_name, coord_x, coord_y, event_date, status,
  created_at, updated_at
) on table public.lost_items to authenticated;
grant insert (
  reporter_id, location_id, title, description, category, color, brand,
  tags, building, location_name, coord_x, coord_y, event_date
) on table public.lost_items to authenticated;
grant update (
  location_id, title, description, category, color, brand,
  tags, building, location_name, coord_x, coord_y, event_date, status
) on table public.lost_items to authenticated;
grant delete on table public.lost_items to authenticated;

grant select (
  id, reporter_id, location_id, title, description, category, color, brand,
  tags, building, location_name, coord_x, coord_y, event_date, status,
  created_at, updated_at
) on table public.found_items to authenticated;
grant insert (
  reporter_id, location_id, title, description, category, color, brand,
  tags, building, location_name, coord_x, coord_y, event_date
) on table public.found_items to authenticated;
grant update (
  location_id, title, description, category, color, brand,
  tags, building, location_name, coord_x, coord_y, event_date, status
) on table public.found_items to authenticated;
grant delete on table public.found_items to authenticated;

-- Item images: read-only metadata; uploads/registrations/deletions are backend service_role only
grant select (id, item_type, lost_item_id, found_item_id, is_primary, created_at)
  on table public.item_images to authenticated;

-- Verification questions: backend-only writes; client SELECT excludes expected_answer_hint
grant select (id, item_type, lost_item_id, found_item_id, question_text, created_by, created_at)
  on table public.verification_questions to authenticated;

-- AI matches: read-only bounded by reporter/admin RLS; writes are backend service_role only
grant select on table public.ai_matches to authenticated;

-- Ownership claims: column-restricted SELECT excludes ai_assessment (owner/admin access via Express backend);
-- claim submissions & reviews are backend service_role only
grant select (
  id, item_type, lost_item_id, found_item_id, owner_id, claimant_id,
  message, status, reviewer_note, reviewed_by, reviewed_at, created_at, updated_at
) on table public.ownership_claims to authenticated;

-- Verification responses: read-only bounded by respondent/owner/admin RLS; submissions are backend service_role only
grant select on table public.verification_responses to authenticated;

-- Notifications (Supabase Realtime): RLS limits SELECT/UPDATE to user_id = auth.uid(); column UPDATE only on read
grant select on table public.notifications to authenticated;
grant update (read) on table public.notifications to authenticated;

-- Recovery records: read-only bounded by parties/admin RLS; inserts are backend service_role only
grant select on table public.recovery_records to authenticated;

-- Admin activity logs: read-only bounded by is_admin() RLS; inserts are backend service_role only
grant select on table public.admin_activity_logs to authenticated;
