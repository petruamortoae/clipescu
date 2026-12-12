-- Profile pictures (shared PRD, section 25.3). Public to read, written only by the server, which
-- checks the owner and the file. No storage policy: nobody else can write here.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;
