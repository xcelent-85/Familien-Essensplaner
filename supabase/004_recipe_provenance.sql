-- Alpha 0.3: nachvollziehbare Rezeptquellen und kommerziell nutzbare Lizenzen
-- Im Supabase SQL Editor ausführen, bevor neue externe Rezepte veröffentlicht werden.
-- Bestehende veröffentlichte Rezepte bleiben sichtbar, werden aber ausdrücklich als
-- ungeprüfter Altbestand markiert und nicht als kommerziell freigegeben behandelt.
alter table public.recipe_catalog
  add column if not exists source_name text,
  add column if not exists source_author text,
  add column if not exists source_title text,
  add column if not exists source_url text,
  add column if not exists source_year text,
  add column if not exists source_license text,
  add column if not exists source_attribution text,
  add column if not exists license_review_status text not null default 'review_required';

update public.recipe_catalog
set license_review_status = 'legacy_unverified'
where license_review_status = 'review_required'
  and is_published = true
  and source_name is null
  and source_license is null;

alter table public.recipe_catalog
  drop constraint if exists recipe_catalog_license_review_status_check;
alter table public.recipe_catalog
  add constraint recipe_catalog_license_review_status_check
  check (license_review_status in ('review_required','approved_public_domain','approved_cc0','approved_cc_by','legacy_unverified','rejected'));

alter table public.recipe_catalog
  drop constraint if exists recipe_catalog_publish_license_check;
alter table public.recipe_catalog
  add constraint recipe_catalog_publish_license_check
  check (is_published = false or license_review_status in ('approved_public_domain','approved_cc0','approved_cc_by','legacy_unverified'));

create index if not exists recipe_catalog_license_review_idx
  on public.recipe_catalog (license_review_status, is_published);

comment on column public.recipe_catalog.license_review_status is
  'Freigabestatus der Rechteprüfung. Neue externe Rezepte bleiben review_required und unveröffentlicht, bis sie geprüft sind.';
comment on column public.recipe_catalog.source_attribution is
  'Vorgeschriebener Quellen-/Urheberhinweis für die Anzeige am Rezept.';
