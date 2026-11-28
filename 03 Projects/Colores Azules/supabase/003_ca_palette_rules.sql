-- Colores Azules: palette rule fields on ca_choices (harmony, style, anchor hue, anchor source).
-- Applied as migration ca_choices_palette_rules. Existing rows keep nulls.
alter table public.ca_choices
  add column if not exists harmony text,
  add column if not exists style text,
  add column if not exists anchor_hue numeric,
  add column if not exists anchor_source text check (anchor_source in ('calibration', 'explore', 'revisit', 'all'));
