#!/usr/bin/env node
/**
 * Importiert geeignete Datensätze aus dem Open Recipe Archive in die private
 * Prüftabelle recipe_import_candidates. Niemals direkte Veröffentlichung.
 *
 * Node.js 18+. Für --write: SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY.
 *
 * Beispiele:
 *   node scripts/import-open-recipe-archive.mjs --collection german-kitchen --limit 100
 *   node scripts/import-open-recipe-archive.mjs --collections german-kitchen,wiener-kueche,cucina-italiana --limit 500
 *   node scripts/import-open-recipe-archive.mjs --all --limit 54843
 *   node scripts/import-open-recipe-archive.mjs --all --limit 1000 --write
 */
const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const values = (flag) => argv.flatMap((arg, i) => arg === flag && argv[i + 1] ? [argv[i + 1]] : []);
const value = (flag, fallback) => values(flag)[0] || fallback;
const numeric = (flag, fallback, max) => Math.max(1, Math.min(max, Number(value(flag, String(fallback))) || fallback));
const write = has("--write");
const allCollections = has("--all");
const explicitCollections = [
  ...values("--collection"),
  ...values("--collections").flatMap(value => value.split(","))
].map(value => value.trim()).filter(Boolean);
const limit = numeric("--limit", 500, 54843);
const perCollectionLimit = has("--per-collection") ? numeric("--per-collection", 1, 54843) : 0;
const sourceKey = "open-recipe-archive";
const sourceName = "Open Recipe Archive";
const base = "https://raw.githubusercontent.com/AdamBouhmad/open-recipe-archive/main/collections";
const indexUrl = "https://raw.githubusercontent.com/AdamBouhmad/open-recipe-archive/main/index/collections.json";
const allowedLicenses = new Set(["public-domain", "cc0-1.0", "cc-by-4.0", "cc-by-3.0", "cc-by-2.5", "cc-by-2.0"]);
const ignoredTokens = new Set(["g","kg","mg","ml","l","el","tl","teel","prise","etwas","nach","geschmack","gramm","liter"]);

function fail(message) { console.error(message); process.exit(1); }
function normalize(input = "") {
  return String(input).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("de").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, " ").trim();
}
function parseSections(body) {
  const ingredientMatch = body.match(/## Ingredients\s*([\s\S]*?)(?=\n## Directions|$)/i);
  const directionMatch = body.match(/## Directions\s*([\s\S]*)$/i);
  const ingredients = (ingredientMatch?.[1] || "").split(/\r?\n/)
    .map(line => line.replace(/^\s*[-*+]\s*/, "").trim())
    .filter(line => line && !/^#+\s/.test(line));
  const steps = (directionMatch?.[1] || "").split(/\r?\n/)
    .map(line => line.replace(/^\s*\d+[.)]\s*/, "").trim())
    .filter(line => line && !/^#+\s/.test(line));
  return { ingredients, instructions: steps.join("\n") };
}
function ingredientTokens(ingredients) {
  const tokens = new Set();
  for (const ingredient of ingredients) for (const token of normalize(ingredient).split(" ")) {
    if (token.length > 2 && !ignoredTokens.has(token) && !/^\d+$/.test(token)) tokens.add(token);
  }
  return [...tokens].sort();
}
function similarity(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const token of A) if (B.has(token)) common++;
  return common / (A.size + B.size - common);
}
async function getJson(url) {
  const response = await fetch(url, { headers: { "User-Agent": "Familien-Essensplaner-recipe-import/2.0" } });
  if (!response.ok) throw new Error("Abruf fehlgeschlagen (" + response.status + "): " + url);
  return response.json();
}
async function getText(url) {
  const response = await fetch(url, { headers: { "User-Agent": "Familien-Essensplaner-recipe-import/2.0" } });
  if (!response.ok) throw new Error("Abruf fehlgeschlagen (" + response.status + "): " + url);
  return response.text();
}
const collections = await getJson(indexUrl);
let selected;
if (allCollections && explicitCollections.length) fail("--all und --collection/--collections bitte nicht kombinieren.");
if (allCollections) selected = collections;
else if (explicitCollections.length) {
  const wanted = new Set(explicitCollections);
  selected = collections.filter(item => wanted.has(item.slug));
  const missing = [...wanted].filter(slug => !selected.some(item => item.slug === slug));
  if (missing.length) fail("Unbekannte Sammlung(en): " + missing.join(", "));
} else {
  const slug = "german-kitchen";
  selected = collections.filter(item => item.slug === slug);
}
if (!selected.length) fail("Keine Quellsammlungen ausgewählt.");

const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
let catalogFingerprints = [];
if (write) {
  if (!supabaseUrl || !serviceKey) fail("Für --write werden SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY benötigt.");
  const response = await fetch(supabaseUrl + "/rest/v1/recipe_catalog?select=title,ingredients&is_published=eq.true", {
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }
  });
  if (!response.ok) fail("Der veröffentlichte Rezeptkatalog konnte nicht gelesen werden: " + await response.text());
  const existing = await response.json();
  catalogFingerprints = existing.map(recipe => ({
    title: normalize(recipe.title),
    ingredients: ingredientTokens(Array.isArray(recipe.ingredients) ? recipe.ingredients : [])
  }));
}

const candidates = [];
const collectionStats = [];
let excludedLicense = 0, excludedProvenance = 0, excludedIncomplete = 0;
for (const collection of selected) {
  if (candidates.length >= limit) break;
  const raw = await getText(base + "/" + collection.slug + "/recipes.jsonl");
  const rows = raw.split(/\r?\n/).filter(Boolean);
  let acceptedHere = 0, seen = 0;
  for (const line of rows) {
    if (candidates.length >= limit) break;
    if (perCollectionLimit && acceptedHere >= perCollectionLimit) break;
    seen++;
    let recipe;
    try { recipe = JSON.parse(line); } catch { continue; }
    const license = String(recipe.license || "").toLowerCase().trim();
    if (!allowedLicenses.has(license)) { excludedLicense++; continue; }
    const sourceUrl = String(recipe.source_url || "");
    if (!recipe.author || !recipe.source_title || !/^https:\/\//i.test(sourceUrl)) {
      excludedProvenance++; continue;
    }
    const { ingredients, instructions } = parseSections(recipe.body || "");
    const instructionCount = instructions.split("\n").filter(Boolean).length;
    if (!recipe.title || ingredients.length < 3 || instructionCount < 2) {
      excludedIncomplete++; continue;
    }
    const titleKey = normalize(recipe.title);
    const fingerprint = ingredientTokens(ingredients);
    const matches = catalogFingerprints.map(item => ({
      title: item.title,
      titleMatch: item.title === titleKey,
      ingredientSimilarity: Number(similarity(fingerprint, item.ingredients).toFixed(3))
    })).filter(item => item.titleMatch || item.ingredientSimilarity >= 0.55)
      .sort((a,b) => Number(b.titleMatch)-Number(a.titleMatch) || b.ingredientSimilarity-a.ingredientSimilarity)
      .slice(0,5);
    const earlier = candidates.map(item => ({
      title: item.normalized_title,
      titleMatch: item.normalized_title === titleKey,
      ingredientSimilarity: Number(similarity(fingerprint, item.ingredient_fingerprint).toFixed(3))
    })).filter(item => item.titleMatch || item.ingredientSimilarity >= 0.55)
      .sort((a,b) => Number(b.titleMatch)-Number(a.titleMatch) || b.ingredientSimilarity-a.ingredientSimilarity)
      .slice(0,5);
    matches.push(...earlier.map(item => ({...item,matchScope:"same_import_run"})));
    const attribution = [recipe.author, recipe.source_title, recipe.source_year, sourceUrl].filter(Boolean).join(" · ");
    candidates.push({
      source_key: sourceKey,
      source_recipe_id: recipe.slug,
      source_name: sourceName,
      source_collection: collection.slug,
      source_title: recipe.title,
      source_author: recipe.author,
      source_work_title: recipe.source_title,
      source_year: recipe.source_year || null,
      source_url: sourceUrl,
      source_license: license,
      source_attribution: attribution,
      source_language: recipe.language || recipe.lang || "unknown",
      source_body: recipe.body || "",
      culture: recipe.culture || collection.culture || null,
      tags: Array.isArray(recipe.tags) ? recipe.tags : [],
      ingredients,
      instructions,
      servings: null,
      prep_minutes: null,
      cook_minutes: null,
      normalized_title: titleKey,
      ingredient_fingerprint: fingerprint,
      duplicate_matches: matches,
      quality_status: matches.length ? "duplicate_suspected" : "review_required",
      rights_status: "review_required",
      adaptation_status: "not_started",
      review_notes: "Historische Quelle. Sprache und Maße prüfen; gegebenenfalls übersetzen und eigenständig redaktionell anpassen. Zubereitungszeiten und Portionsmengen fehlen häufig. Originaltext bleibt nur zur privaten Nachvollziehbarkeit erhalten. Rechte- und Qualitätsfreigabe sind manuell erforderlich."
    });
    acceptedHere++;
  }
  collectionStats.push({ slug: collection.slug, available: collection.recipe_count, scanned: seen, candidates: acceptedHere });
}
const counts = {
  sourceCollections: selected.length,
  candidates: candidates.length,
  possibleDuplicates: candidates.filter(item => item.duplicate_matches.length).length,
  excludedLicense,
  excludedMissingProvenance: excludedProvenance,
  excludedIncomplete,
  licenseBreakdown: Object.fromEntries([...new Set(candidates.map(item => item.source_license))].map(license =>
    [license, candidates.filter(item => item.source_license === license).length]))
};
console.log(JSON.stringify({
  mode: write ? "WRITE_TO_PRIVATE_REVIEW_TABLE" : "DRY_RUN",
  selectedCollections: selected.map(item => item.slug),
  counts, collectionStats,
  preview: candidates.slice(0,5).map(({source_title,source_collection,source_language,ingredients,instructions,source_license})=>({
    source_title,source_collection,source_language,ingredients,instructions:instructions.slice(0,220),source_license
  }))
}, null, 2));
if (write && candidates.length) {
  for (let offset=0; offset<candidates.length; offset+=100) {
    const response = await fetch(supabaseUrl + "/rest/v1/recipe_import_candidates?on_conflict=source_key,source_recipe_id", {
      method:"POST",
      headers:{apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},
      body:JSON.stringify(candidates.slice(offset,offset+100))
    });
    if (!response.ok) fail("Importbatch fehlgeschlagen: "+await response.text());
  }
  console.log("Import abgeschlossen. Alle Datensätze bleiben unveröffentlicht in recipe_import_candidates.");
}
