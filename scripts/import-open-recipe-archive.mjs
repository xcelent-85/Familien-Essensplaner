#!/usr/bin/env node
/**
 * Importiert einen begrenzten, nachvollziehbaren Rezeptbestand in die private
 * Prüftabelle recipe_import_candidates. Es wird niemals recipe_catalog beschrieben.
 *
 * Voraussetzungen:
 *   Node.js 18+
 *   SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY (nur bei --write)
 *
 * Beispiele:
 *   node scripts/import-open-recipe-archive.mjs --limit 25
 *   node scripts/import-open-recipe-archive.mjs --collection german-kitchen --limit 100 --write
 */
const args = new Set(process.argv.slice(2));
const value = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
};
const collection = value("--collection", "german-kitchen");
const limit = Math.max(1, Math.min(500, Number(value("--limit", "25")) || 25));
const write = args.has("--write");
const sourceKey = "open-recipe-archive";
const sourceName = "Open Recipe Archive";
const base = "https://raw.githubusercontent.com/AdamBouhmad/open-recipe-archive/main/collections";
const collectionIndexUrl = "https://raw.githubusercontent.com/AdamBouhmad/open-recipe-archive/main/index/collections.json";

function fail(message) {
  console.error(message);
  process.exit(1);
}
function normalize(value = "") {
  return String(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("de").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, " ").trim();
}
function parseSections(body) {
  const ingredientMatch = body.match(/## Ingredients\s*([\s\S]*?)(?=\n## Directions|$)/i);
  const directionMatch = body.match(/## Directions\s*([\s\S]*)$/i);
  const ingredients = (ingredientMatch?.[1] || "").split("\n")
    .map(line => line.replace(/^\s*[-*]\s*/, "").trim())
    .filter(Boolean);
  const instructions = (directionMatch?.[1] || "").split("\n")
    .map(line => line.replace(/^\s*\d+[.)]\s*/, "").trim())
    .filter(Boolean).join("\n");
  return { ingredients, instructions };
}
function ingredientTokens(ingredients) {
  const ignored = new Set(["g","kg","ml","l","el","tl","teel","prise","etwas","nach","geschmack","gramm","liter"]);
  const tokens = new Set();
  for (const ingredient of ingredients) {
    for (const token of normalize(ingredient).split(" ")) {
      if (token.length > 2 && !ignored.has(token) && !/^\d+$/.test(token)) tokens.add(token);
    }
  }
  return [...tokens].sort();
}
function similarity(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const item of A) if (B.has(item)) common++;
  return common / (A.size + B.size - common);
}
async function getJson(url) {
  const response = await fetch(url, { headers: { "User-Agent": "Familien-Essensplaner-recipe-import/1.0" } });
  if (!response.ok) throw new Error("Abruf fehlgeschlagen (" + response.status + "): " + url);
  return response.json();
}
async function getText(url) {
  const response = await fetch(url, { headers: { "User-Agent": "Familien-Essensplaner-recipe-import/1.0" } });
  if (!response.ok) throw new Error("Abruf fehlgeschlagen (" + response.status + "): " + url);
  return response.text();
}

const collections = await getJson(collectionIndexUrl);
const selected = collections.find(item => item.slug === collection);
if (!selected) fail("Unbekannte Sammlung: " + collection);
const records = (await getText(`${base}/${collection}/recipes.jsonl`))
  .split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
let existing = [];
if (write) {
  if (!supabaseUrl || !serviceKey) fail("Für --write werden SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY benötigt.");
  const response = await fetch(supabaseUrl + "/rest/v1/recipe_catalog?select=title,ingredients&is_published=eq.true", {
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }
  });
  if (!response.ok) fail("Der vorhandene Rezeptkatalog konnte nicht gelesen werden: " + await response.text());
  existing = await response.json();
}
const catalogFingerprints = existing.map(recipe => ({
  title: normalize(recipe.title),
  ingredients: ingredientTokens(Array.isArray(recipe.ingredients) ? recipe.ingredients : [])
}));
const candidates = [];
for (const recipe of records) {
  if (candidates.length >= limit) break;
  const { ingredients, instructions } = parseSections(recipe.body || "");
  if (!recipe.title || ingredients.length < 3 || instructions.split("\n").filter(Boolean).length < 2) continue;
  const titleKey = normalize(recipe.title);
  const fingerprint = ingredientTokens(ingredients);
  const matches = catalogFingerprints.map(item => ({
    title: item.title,
    titleMatch: item.title === titleKey,
    ingredientSimilarity: Number(similarity(fingerprint, item.ingredients).toFixed(3))
  })).filter(item => item.titleMatch || item.ingredientSimilarity >= 0.55)
    .sort((a, b) => Number(b.titleMatch) - Number(a.titleMatch) || b.ingredientSimilarity - a.ingredientSimilarity)
    .slice(0, 5);
  const earlierCandidates = candidates.map(item => ({
    title: item.normalized_title,
    titleMatch: item.normalized_title === titleKey,
    ingredientSimilarity: Number(similarity(fingerprint, item.ingredient_fingerprint).toFixed(3))
  })).filter(item => item.titleMatch || item.ingredientSimilarity >= 0.55)
    .sort((a, b) => Number(b.titleMatch) - Number(a.titleMatch) || b.ingredientSimilarity - a.ingredientSimilarity)
    .slice(0, 5);
  matches.push(...earlierCandidates.map(item => ({ ...item, matchScope: "same_import_batch" })));
  const rights = String(recipe.license || "").toLowerCase();
  const rightsStatus = rights === "public-domain" ? "review_required" :
    rights === "cc0-1.0" ? "review_required" : "review_required";
  candidates.push({
    source_key: sourceKey,
    source_recipe_id: recipe.slug,
    source_name: sourceName,
    source_collection: recipe.collection_name || selected.name,
    source_title: recipe.title,
    source_author: recipe.author || null,
    source_work_title: recipe.source_title || null,
    source_year: recipe.source_year || null,
    source_url: recipe.source_url || null,
    source_license: recipe.license || "unspecified",
    source_attribution: [recipe.author, recipe.source_title, recipe.source_year, recipe.source_url].filter(Boolean).join(" · "),
    culture: recipe.culture || selected.culture || null,
    tags: recipe.tags || [],
    ingredients,
    instructions,
    servings: null,
    prep_minutes: null,
    cook_minutes: null,
    normalized_title: titleKey,
    ingredient_fingerprint: fingerprint,
    duplicate_matches: matches,
    quality_status: matches.length ? "duplicate_suspected" : "review_required",
    rights_status: rightsStatus,
    review_notes: "Historischer Quelltext: Sprache, Mengen, heutige Lebensmittelsicherheit und Familien-Eignung manuell prüfen. Keine automatische Veröffentlichung."
  });
}
const counts = {
  sourceRecipes: records.length,
  candidates: candidates.length,
  possibleDuplicates: candidates.filter(item => item.duplicate_matches.length).length,
  missingSourceUrl: candidates.filter(item => !item.source_url).length,
  licenses: Object.fromEntries([...new Set(candidates.map(item => item.source_license))].map(license =>
    [license, candidates.filter(item => item.source_license === license).length]))
};
console.log(JSON.stringify({ collection, collectionRecipes: selected.recipe_count, mode: write ? "WRITE_TO_PRIVATE_REVIEW_TABLE" : "DRY_RUN", counts, preview: candidates.slice(0, 5).map(({ source_title, ingredients, instructions, source_license, duplicate_matches }) => ({ source_title, ingredients, instructions: instructions.slice(0, 220), source_license, duplicate_matches })) }, null, 2));
if (write && candidates.length) {
  for (let offset = 0; offset < candidates.length; offset += 100) {
    const batch = candidates.slice(offset, offset + 100);
    const response = await fetch(supabaseUrl + "/rest/v1/recipe_import_candidates?on_conflict=source_key,source_recipe_id", {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: "Bearer " + serviceKey,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify(batch)
    });
    if (!response.ok) fail("Importbatch fehlgeschlagen: " + await response.text());
  }
  console.log("Import abgeschlossen. Kandidaten liegen ausschließlich in recipe_import_candidates und sind nicht veröffentlicht.");
}
