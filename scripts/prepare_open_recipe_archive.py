#!/usr/bin/env python3
"""Prepare German Open Recipe Archive records for manual licensing/quality review.

This script does NOT publish or write to Supabase. It only creates a review JSON.
Only records explicitly marked public-domain and carrying complete provenance are
considered. Human review remains mandatory before importing or publishing.
"""
from __future__ import annotations
import json
import re
import urllib.request
from pathlib import Path

SOURCE_URL = (
    "https://raw.githubusercontent.com/AdamBouhmad/open-recipe-archive/"
    "main/collections/german-kitchen/recipes.jsonl"
)
OUTPUT = Path("data/open-recipe-archive-german-review.json")

def section(body: str, heading: str) -> str:
    match = re.search(
        rf"##\\s*{re.escape(heading)}\\s*\\n(.*?)(?=\\n##\\s|\\Z)",
        body, flags=re.IGNORECASE | re.DOTALL,
    )
    return match.group(1).strip() if match else ""

def bullet_items(text: str) -> list[str]:
    return [
        re.sub(r"^\\s*[-*+]\\s*", "", line).strip()
        for line in text.splitlines()
        if re.match(r"^\\s*[-*+]\\s+\\S", line)
    ]

def numbered_steps(text: str) -> list[str]:
    return [
        re.sub(r"^\\s*\\d+[.)]\\s*", "", line).strip()
        for line in text.splitlines()
        if re.match(r"^\\s*\\d+[.)]\\s+\\S", line)
    ]

def main() -> None:
    request = urllib.request.Request(
        SOURCE_URL, headers={"User-Agent": "Familien-Essensplaner-recipe-review/1.0"}
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        raw = response.read().decode("utf-8")

    candidates, skipped = [], 0
    for line in raw.splitlines():
        if not line.strip():
            continue
        try:
            item = json.loads(line)
        except json.JSONDecodeError:
            skipped += 1
            continue

        body = item.get("body") or ""
        ingredients = bullet_items(section(body, "Ingredients"))
        steps = numbered_steps(section(body, "Directions"))
        source_url = item.get("source_url") or ""

        if (
            item.get("license") != "public-domain"
            or not item.get("title") or not item.get("author")
            or not item.get("source_title")
            or not source_url.startswith("https://")
            or len(ingredients) < 3 or len(steps) < 2
        ):
            skipped += 1
            continue

        candidates.append({
            "slug": "ora-" + (item.get("slug") or ""),
            "title": item["title"],
            "description": "Historisches Rezept aus " + item["source_title"],
            "category": "Historisch",
            "prep_minutes": 0, "cook_minutes": 0, "servings": 3,
            "ingredients": ingredients,
            "instructions": "\\n".join(
                f"{index + 1}. {step}" for index, step in enumerate(steps)
            ),
            "is_published": False,
            "source_name": "Open Recipe Archive",
            "source_author": item["author"],
            "source_title": item["source_title"],
            "source_url": source_url,
            "source_year": item.get("source_year"),
            "source_license": "Public Domain (Quell-Datensatz: public-domain)",
            "source_attribution": (
                f"{item['author']}, {item['source_title']} "
                f"({item.get('source_year', 'Jahr unbekannt')}); "
                "bereitgestellt durch Open Recipe Archive"
            ),
            "license_review_status": "review_required",
            "source_record_slug": item.get("slug"),
            "source_collection": item.get("collection"),
            "review_notes": [
                "Urheberrechtsschutz des konkreten Ursprungswerks prüfen.",
                "Historische Zutaten und Maßeinheiten modernisieren.",
                "Zutaten und Zubereitung auf Vollständigkeit und Verständlichkeit prüfen.",
                "Zubereitungs- und Vorbereitungszeit nicht aus dem Datensatz ableitbar.",
                "Erst nach manueller Freigabe in Supabase übernehmen und veröffentlichen.",
            ],
        })

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps({
        "source": "Open Recipe Archive – Die Deutsche Küche",
        "source_url": SOURCE_URL,
        "source_repository_license": "Unlicense (code only; recipe rights assessed per record)",
        "candidate_count": len(candidates),
        "skipped_count": skipped,
        "automatic_import": False,
        "records": candidates,
    }, ensure_ascii=False, indent=2) + "\\n", encoding="utf-8")
    print(f"Prüfkandidaten: {len(candidates)}")
    print(f"Ausgeschlossen/unvollständig: {skipped}")
    print(f"Datei: {OUTPUT}")
    print("Es wurde nichts in Supabase veröffentlicht.")

if __name__ == "__main__":
    main()
