# Rezeptquellen- und Lizenzrichtlinie

Diese Richtlinie gilt für alle Rezepttexte, Zutatenlisten, Anleitungen, Bilder,
Übersetzungen und sonstigen Inhalte im Familien-Essensplaner.

## Verbindliche Grundsätze

- Keine kostenpflichtigen Rezeptdatenbanken, APIs oder Abonnements.
- Keine Inhalte mit NC-/NonCommercial-Bedingung.
- Keine Inhalte mit ungeklärter Herkunft oder unklarer Lizenz.
- Keine Übernahme von Rezepttexten oder Fotos von Webseiten allein deshalb,
  weil sie frei erreichbar sind.
- Bevorzugte Rechtebasis: Public Domain, CC0 und CC BY.
- CC BY wird nur genutzt, wenn Autor, Quelle, Lizenz und erforderlicher Hinweis
  dauerhaft am Rezept gespeichert und angezeigt werden können.
- CC BY-SA, GFDL und sonstige Share-Alike-/Copyleft-Lizenzen werden zunächst
  nicht importiert, um Lizenzkopplungen und Weitergabepflichten zu vermeiden.
- Bilder werden separat geprüft; eine Rezeptlizenz umfasst nicht automatisch
  das dazugehörige Foto.

## Veröffentlichungsprozess

Jeder externe Datensatz muss vor Veröffentlichung:
1. eine konkrete Originalquelle und einen Autor bzw. Rechteinhaber haben,
2. eine nachweisbare Lizenz oder einen belastbaren Public-Domain-Status haben,
3. eine kommerzielle Nutzung und Bearbeitung erlauben,
4. vollständige Quellen-/Attributionsdaten besitzen, soweit vorgeschrieben,
5. inhaltlich auf Zutaten, Mengen, Zubereitung und Alltagstauglichkeit geprüft sein,
6. auf Titel- und Zutaten-Dubletten geprüft sein.

Neue externe Rezepte starten immer mit is_published=false und
license_review_status=review_required. Erst nach manueller Rechte- und
Qualitätsprüfung dürfen sie als approved_public_domain, approved_cc0 oder
approved_cc_by freigegeben und veröffentlicht werden.

Der bisherige Rezeptbestand wird durch die Migration als
legacy_unverified markiert. Er bleibt für den laufenden Testbetrieb sichtbar,
gilt aber nicht als kommerziell freigegeben. Vor einem öffentlichen oder
kommerziellen Start muss auch dieser Altbestand einzeln geprüft, ersetzt oder
entfernt werden.

## Erste Quelle: Open Recipe Archive

Repository: https://github.com/AdamBouhmad/open-recipe-archive
Deutsche Sammlung: https://github.com/AdamBouhmad/open-recipe-archive/tree/main/collections/german-kitchen

Das Repository enthält eine Unlicense für den Programmcode. Rezeptdatensätze
tragen zusätzlich ein eigenes Feld license; für die erste Kandidatenauswahl
werden ausschließlich Datensätze mit license=public-domain berücksichtigt.
Die Unlicense des Repository-Codes wird ausdrücklich nicht als pauschale Lizenz
für sämtliche Rezepttexte behandelt.

Der erste Prüflauf ist bewusst nur ein Kandidatenexport. Er veröffentlicht
nichts automatisch. Das Skript
scripts/prepare_open_recipe_archive.py lädt die deutsche JSONL-Sammlung und
erstellt data/open-recipe-archive-german-review.json. Jeder Datensatz bleibt
review_required und unveröffentlicht, bis die konkrete Quelle und die
Alltagstauglichkeit geprüft wurden.

## Quellen, die derzeit nicht übernommen werden

- Open Global Recipes: nach eigener Dokumentation nicht für kommerzielle
  Weiterverbreitung von Rezepttexten freigegeben.
- TheMealDB: kostenloser Zugang ist keine hinreichende Freigabe für unser
  geplantes kommerzielles Modell.
- Wikibooks/CC BY-SA und andere Share-Alike-Bestände: vorerst ausgeschlossen.
- Sonstige Scrapes ohne Rechtekette: ausgeschlossen.

## Vorbehalt

Diese technische Richtlinie ist eine konservative Produktentscheidung und
keine Rechtsberatung. Vor einem kommerziellen Start ist eine rechtliche Prüfung
der konkreten Datensätze, Quellen und Bearbeitungen erforderlich.
