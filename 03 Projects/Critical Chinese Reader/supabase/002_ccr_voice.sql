-- Critical Chinese Reader: voice notes, each pinned to a place in a text. Owner only.
-- The sound is in the private bucket ccr-voice (<article>/<note>.<ext>); the words and the place are in ccr_voice_notes.
-- Deleting a note removes the sound and empties the words; the row stays, so other devices learn that it is gone.

create table if not exists public.ccr_voice_notes (
  id            text primary key check (id ~ '^v-[a-z0-9-]{6,40}$'),
  article_id    text not null references public.ccr_articles(id) on delete cascade,
  paragraph_id  text not null check (paragraph_id ~ '^p[0-9]{2,4}$'),
  sentence_id   text check (sentence_id ~ '^p[0-9]{2,4}s[0-9]{1,3}$'),       -- null: the note is about the paragraph
  start_at      integer check (start_at between 0 and 5000),                -- null: the note is about the sentence
  quote         text not null default '' check (char_length(quote) <= 400),  -- the words it was dropped on
  mode          text not null default '' check (mode in ('', 'compare', 'chinese', 'pinyin')),   -- how the text was being read
  kind          text not null default '' check (kind in ('', 'language', 'interpretation', 'response')),
  source        text not null check (source in ('sound', 'speech', 'typed')),
  seconds       numeric(7,1) not null default 0 check (seconds between 0 and 3600),
  storage_path  text check (storage_path ~ '^[a-z0-9-]{1,60}/v-[a-z0-9-]{6,40}\.(m4a|webm|ogg)$'),
  transcript    text not null default '' check (char_length(transcript) <= 20000),
  transcript_by text not null default '' check (transcript_by in ('', 'browser', 'whisper', 'person')),
  lang          text not null default '' check (lang in ('', 'en', 'zh', 'mixed')),
  version       text not null default '' check (char_length(version) <= 20),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  check (start_at is null or sentence_id is not null)
);
create index if not exists ccr_voice_notes_place on public.ccr_voice_notes (article_id, paragraph_id);

alter table public.ccr_voice_notes enable row level security;
revoke all on public.ccr_voice_notes from anon, authenticated;
grant select, insert, update on public.ccr_voice_notes to authenticated;

drop policy if exists "Owner reads ccr_voice_notes"   on public.ccr_voice_notes;
drop policy if exists "Owner adds ccr_voice_notes"    on public.ccr_voice_notes;
drop policy if exists "Owner updates ccr_voice_notes" on public.ccr_voice_notes;
create policy "Owner reads ccr_voice_notes"   on public.ccr_voice_notes for select to authenticated using ((select public.family_role()) = 'owner');
create policy "Owner adds ccr_voice_notes"    on public.ccr_voice_notes for insert to authenticated with check ((select public.family_role()) = 'owner');
create policy "Owner updates ccr_voice_notes" on public.ccr_voice_notes for update to authenticated using ((select public.family_role()) = 'owner') with check ((select public.family_role()) = 'owner');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ccr-voice', 'ccr-voice', false, 20971520, array['audio/mp4', 'audio/webm', 'audio/ogg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Owner hears ccr-voice"   on storage.objects;
drop policy if exists "Owner adds ccr-voice"    on storage.objects;
drop policy if exists "Owner deletes ccr-voice" on storage.objects;
create policy "Owner hears ccr-voice"   on storage.objects for select to authenticated using (bucket_id = 'ccr-voice' and (select public.family_role()) = 'owner');
create policy "Owner adds ccr-voice"    on storage.objects for insert to authenticated with check (bucket_id = 'ccr-voice' and (select public.family_role()) = 'owner');
create policy "Owner deletes ccr-voice" on storage.objects for delete to authenticated using (bucket_id = 'ccr-voice' and (select public.family_role()) = 'owner');

insert into public.app_table_registry (app, object_name, object_type, access, description, repo) values
('critical-chinese-reader', 'ccr_voice_notes', 'table', 'owner', 'Critical Chinese Reader (03 Projects/Critical Chinese Reader): voice, spoken and typed notes, each pinned to a word, sentence or paragraph, with the transcript. Sound in the private bucket ccr-voice. Owner role only.', 'ShimmyCane/Index')
on conflict (app, object_name) do nothing;
