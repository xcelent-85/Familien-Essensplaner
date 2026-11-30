-- Alpha 0.3: private, benutzergebundene Rezeptbibliothek
-- Die Tabelle ist vorbereitet, wird aber erst nach manueller Prüfung befüllt.
-- Sichtbarkeit bleibt unabhängig vom Feldwert ausschließlich auf den Eigentümer beschränkt.

create table if not exists public.private_recipes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  visibility text not null default 'private'
    check (visibility in ('private','family','public')),
  title text not null,
  description text,
  category text not null default 'Sonstiges',
  cuisine text,
  prep_minutes integer check (prep_minutes is null or prep_minutes >= 0),
  cook_minutes integer check (cook_minutes is null or cook_minutes >= 0),
  servings integer not null default 3 check (servings > 0),
  ingredients jsonb not null default '[]'::jsonb check (jsonb_typeof(ingredients) = 'array'),
  instructions text not null default '',
  image_url text,
  tags jsonb not null default '[]'::jsonb check (jsonb_typeof(tags) = 'array'),
  source_key text,
  source_recipe_id text,
  source_name text,
  source_author text,
  source_title text,
  source_year text,
  source_url text,
  source_license text,
  source_attribution text,
  source_language text,
  original_title text,
  original_body text,
  adaptation_notes text,
  rights_status text not null default 'review_required'
    check (rights_status in ('review_required','approved_public_domain','approved_cc0','approved_cc_by','rejected','user_created')),
  editorial_status text not null default 'draft'
    check (editorial_status in ('draft','review_required','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, source_key, source_recipe_id)
);

create index if not exists private_recipes_owner_title_idx
  on public.private_recipes (owner_id, title);
create index if not exists private_recipes_owner_category_idx
  on public.private_recipes (owner_id, category, title);
create index if not exists private_recipes_source_idx
  on public.private_recipes (source_key, source_recipe_id)
  where source_key is not null;

alter table public.private_recipes enable row level security;
drop policy if exists "owners manage their private recipes" on public.private_recipes;
create policy "owners manage their private recipes"
  on public.private_recipes
  for all to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

revoke all on public.private_recipes from anon;
grant select, insert, update, delete on public.private_recipes to authenticated;

comment on table public.private_recipes is
  'Persönliche Rezeptbibliothek. Sichtbarkeit ist zunächst technisch immer eigentümergebunden; family/public benötigen später eine gesonderte Freigabe-Policy.';
comment on column public.private_recipes.visibility is
  'Zukunftsfähiges Sichtbarkeitsmerkmal. Derzeit erzwingt RLS unabhängig davon ausschließlich privaten Eigentümerzugriff.';
comment on column public.private_recipes.original_body is
  'Originaltext nur zur privaten Nachvollziehbarkeit; veröffentlichte/adaptierte Texte müssen separat redaktionell und rechtlich geprüft werden.';
