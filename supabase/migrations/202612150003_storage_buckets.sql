-- FindIt AI: Private Supabase Storage Bucket & Policies
-- Uploads and deletions are performed exclusively by the Express backend (service_role)
-- after validating item ownership, MIME type, and file size.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'item-images',
  'item-images',
  false,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Authenticated users can upload item images to own folder" on storage.objects;
drop policy if exists "Owners or admins can delete item images" on storage.objects;

drop policy if exists "Owners or admins can read raw objects" on storage.objects;
create policy "Owners or admins can read raw objects"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'item-images'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );
