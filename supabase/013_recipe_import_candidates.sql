-- Alpha 0.3: kontrollierter Import externer Rezeptquellen
-- Kandidaten bleiben getrennt vom veröffentlichten Rezeptkatalog.
-- Nur service_role darf Importkandidaten lesen oder schreiben.

create table if not exists public.recipe_import_candidates (
  id uuid primary key default gen_random_uuid(),
  source_key text not null,
  source_recipe_id text not null,
  source_name text not null,
  source_collection text,
  source_title text not null,
  source_author text,
  source_work_title text,
  source_year text,
  source_url text,
  source_license text,
  source_attribution text,
  source_language text not null default 'unknown',
  source_body text not null default '',
  culture text,
  tags jsonb not null default '[]'::jsonb check (jsonb_typeof(tags) = 'array'),
  ingredients jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredients) = 'array'),
  instructions text not null default '',
  servings integer,
  prep_minutes integer,
  cook_minutes integer,
  normalized_title text not null,
  ingredient_fingerprint jsonb not null default '[]'::jsonb,
  duplicate_matches jsonb not null default '[]'::jsonb,
  quality_status text not null default 'review_required'
    check (quality_status in ('review_required','incomplete','duplicate_suspected','ready_for_translation','approved','rejected')),
  rights_status text not null default 'review_required'
    check (rights_status in ('review_required','approved_public_domain','approved_cc0','approved_cc_by','rejected')),
  adaptation_status text not null default 'not_started'
    check (adaptation_status in ('not_started','translation_needed','adaptation_needed','editorial_review','approved','rejected')),
  review_notes text,
  imported_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (source_key, source_recipe_id)
);

create index if not exists recipe_import_candidates_review_idx
  on public.recipe_import_candidates (quality_status, rights_status, imported_at desc);
create index if not exists recipe_import_candidates_title_idx
  on public.recipe_import_candidates (normalized_title);
create index if not exists recipe_import_candidates_source_idx
  on public.recipe_import_candidates (source_key, source_collection);

alter table public.recipe_import_candidates enable row level security;
revoke all on public.recipe_import_candidates from anon, authenticated;
grant all on public.recipe_import_candidates to service_role;

comment on table public.recipe_import_candidates is
  'Unveröffentlichte externe Rezeptkandidaten. Import bedeutet ausdrücklich keine Rechtefreigabe oder Veröffentlichung.';
comment on column public.recipe_import_candidates.source_body is
  'Unveränderter Originalquelltext zur Nachvollziehbarkeit; nicht zur direkten Anzeige oder Veröffentlichung bestimmt.';
comment on column public.recipe_import_candidates.adaptation_status is
  'Übersetzung und redaktionelle Anpassung sind getrennte, manuell zu prüfende Schritte.';
