-- Critical Chinese Reader: private library and the owner's checks.
-- Family Supabase project. Owner only: every policy asks family_role() = 'owner', not just "signed in".
-- The writer's text (source_text) can be added but never changed from the browser: it has no update grant.
-- No text, title or name belongs in this file. The rows are private; this file is public.

create table if not exists public.ccr_articles (
  id           text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  parent_id    text references public.ccr_articles(id),          -- a chapter points to its book
  position     integer not null default 0,
  title        text not null check (char_length(title) between 1 and 200),
  author       text not null default '' check (char_length(author) <= 120),
  script       text not null default 'simplified' check (script in ('simplified', 'traditional', 'mixed')),
  origin       text not null default 'paste' check (origin in ('file', 'paste')),
  source_text  text not null check (char_length(source_text) between 1 and 1000000),
  source_hash  text not null check (source_hash ~ '^[0-9a-f]{64}$'),   -- sha-256 of source_text
  body         jsonb,                                            -- the processed article; null = stored, not cut yet
  prepared     text not null default 'none' check (prepared in ('none', 'device', 'checked')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (body is null or (jsonb_typeof(body) = 'object' and body ? 'paragraphs'))
);

create table if not exists public.ccr_checks (
  article_id   text not null references public.ccr_articles(id) on delete cascade,
  sentence_id  text not null check (sentence_id ~ '^p[0-9]{2,4}s[0-9]{1,3}$'),
  start_at     integer not null check (start_at between 0 and 5000),  -- character position in the sentence
  word         text not null check (char_length(word) between 1 and 40),
  verdict      text not null check (verdict in ('ok', 'fix', 'open')),
  pinyin       text not null default '' check (char_length(pinyin) <= 200),
  meaning      text not null default '' check (char_length(meaning) <= 400),
  updated_at   timestamptz not null default now(),
  primary key (article_id, sentence_id, start_at, word)
);

alter table public.ccr_articles enable row level security;
alter table public.ccr_checks   enable row level security;

revoke all on public.ccr_articles, public.ccr_checks from anon, authenticated;
grant select, insert on public.ccr_articles to authenticated;
grant update (title, author, body, prepared, updated_at) on public.ccr_articles to authenticated;
grant select, insert, update on public.ccr_checks to authenticated;

drop policy if exists "Owner reads ccr_articles"   on public.ccr_articles;
drop policy if exists "Owner adds ccr_articles"    on public.ccr_articles;
drop policy if exists "Owner updates ccr_articles" on public.ccr_articles;
create policy "Owner reads ccr_articles"   on public.ccr_articles for select to authenticated using ((select public.family_role()) = 'owner');
create policy "Owner adds ccr_articles"    on public.ccr_articles for insert to authenticated with check ((select public.family_role()) = 'owner');
create policy "Owner updates ccr_articles" on public.ccr_articles for update to authenticated using ((select public.family_role()) = 'owner') with check ((select public.family_role()) = 'owner');

drop policy if exists "Owner reads ccr_checks"   on public.ccr_checks;
drop policy if exists "Owner adds ccr_checks"    on public.ccr_checks;
drop policy if exists "Owner updates ccr_checks" on public.ccr_checks;
create policy "Owner reads ccr_checks"   on public.ccr_checks for select to authenticated using ((select public.family_role()) = 'owner');
create policy "Owner adds ccr_checks"    on public.ccr_checks for insert to authenticated with check ((select public.family_role()) = 'owner');
create policy "Owner updates ccr_checks" on public.ccr_checks for update to authenticated using ((select public.family_role()) = 'owner') with check ((select public.family_role()) = 'owner');

insert into public.app_table_registry (app, object_name, object_type, access, description, repo) values
('critical-chinese-reader', 'ccr_articles', 'table', 'owner', 'Critical Chinese Reader (03 Projects/Critical Chinese Reader): private texts and their prepared form. Owner role only.', 'ShimmyCane/Index'),
('critical-chinese-reader', 'ccr_checks',   'table', 'owner', 'Critical Chinese Reader (03 Projects/Critical Chinese Reader): the owner''s checks and corrections of pinyin and meaning, word by word. Owner role only.', 'ShimmyCane/Index'),
('critical-chinese-reader', 'gen_notes',    'table', 'reads', 'Critical Chinese Reader (03 Projects/Critical Chinese Reader): notes for improvement, project "Critical Chinese Reader".', 'ShimmyCane/Index'),
('critical-chinese-reader', 'family_role',  'function', 'reads', 'Critical Chinese Reader (03 Projects/Critical Chinese Reader): the owner check in its policies.', 'ShimmyCane/Index')
on conflict (app, object_name) do nothing;
