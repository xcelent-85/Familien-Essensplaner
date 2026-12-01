-- Alpha 0.3.37: private Rezepte im gemeinsam gespeicherten Wochenplan
-- Ein privates Rezept wird erst dann in den Familienplan übernommen, wenn der Eigentümer es auswählt.
-- Der Snapshot erlaubt den übrigen Familienmitgliedern, den geplanten Eintrag zu sehen,
-- ohne ihnen Leserechte auf die persönliche Tabelle private_recipes zu geben.

alter table public.weekly_meals
  add column if not exists private_recipe_id uuid;

alter table public.weekly_meals
  add column if not exists private_recipe_snapshot jsonb;

alter table public.weekly_meals
  drop constraint if exists weekly_meals_private_recipe_snapshot_object;

alter table public.weekly_meals
  add constraint weekly_meals_private_recipe_snapshot_object
  check (
    private_recipe_snapshot is null
    or jsonb_typeof(private_recipe_snapshot) = 'object'
  );

create index if not exists weekly_meals_private_recipe_idx
  on public.weekly_meals (family_id, private_recipe_id)
  where private_recipe_id is not null;

comment on column public.weekly_meals.private_recipe_id is
  'ID der privaten Quelle zur Referenz; wird nicht als Freigabe der privaten Rezeptbibliothek verwendet.';

comment on column public.weekly_meals.private_recipe_snapshot is
  'Rezeptdaten-Snapshot, der durch Auswahl im Familien-Wochenplan ausdrücklich mit der Familie geteilt wird.';
