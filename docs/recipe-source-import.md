# Rezeptquellen und skalierbarer Import

## Ziel und Architektur

Der Essensplaner wird zunächst privat genutzt. Die Datenstruktur trennt deshalb drei Ebenen:

1. **Quellkandidaten** in `recipe_import_candidates`: unveränderte Herkunftsdaten, Lizenzhinweise, Originaltext, Dublettenhinweise und Qualitätsstatus. Diese Tabelle ist nur für `service_role` zugänglich.
2. **Private Rezeptbibliothek** in `private_recipes`: später geprüfte, übersetzte und redaktionell angepasste Rezepte. Eigentümerzugriff wird durch Row Level Security erzwungen.
3. **Gemeinsamer Katalog** in `recipe_catalog`: bestehende veröffentlichte Rezepte. Externe Kandidaten werden niemals automatisch hierher kopiert.

Das Feld `visibility` in `private_recipes` bereitet eine spätere Freigabe vor. Es schaltet derzeit ausdrücklich keine Freigabe frei: RLS erlaubt weiterhin ausschließlich dem Eigentümer den Zugriff. Für Familien- oder öffentliche Freigabe wäre später eine separate, bewusst aktivierte Policy erforderlich.

## Quelle 1: Open Recipe Archive

Repository: https://github.com/AdamBouhmad/open-recipe-archive  
Sammlungsindex: https://github.com/AdamBouhmad/open-recipe-archive/blob/main/index/collections.json

Der aktuelle Index weist **54.843 historische Rezepte in 31 Sammlungen** aus. Enthalten sind unter anderem Deutschland, Österreich, Italien, Frankreich, Spanien, Polen, Mexiko, Indien, China, Japan, Skandinavien und weitere Regionen. Die Sammlung ist daher eine breite Grundlage für Vielfalt, aber kein fertiger moderner Familien-Rezeptbestand.

Der Import akzeptiert nur Datensätze mit einer expliziten Lizenz aus dieser Liste: Public Domain, CC0 1.0 oder CC BY (2.0/2.5/3.0/4.0). Datensätze mit fehlender Lizenz, CC BY-SA, NC, ND oder ungeklärter Lizenz werden ausgeschlossen. Auch erlaubte Lizenzangaben werden zunächst **nicht automatisch rechtlich freigegeben**. Autor, Originalwerk, Jahr und HTTPS-Quelllink müssen vorhanden sein.

Die Rezepttexte sind historisch. Viele Datensätze sind nicht deutsch, verwenden alte Maße oder enthalten keine modernen Zeit-/Portionsangaben. Der Import speichert deshalb Originaltext und Quellsprache, setzt aber Übersetzung und redaktionelle Anpassung auf offen. Die Rohtexte werden nicht in der App veröffentlicht.

### Importer

Datei: `scripts/import-open-recipe-archive.mjs`

Node.js 18 oder neuer ist erforderlich. Standardmäßig wird ein unverbindlicher Dry-Run für die deutsche Sammlung ausgeführt:

```powershell
node scripts/import-open-recipe-archive.mjs --collection german-kitchen --limit 100
```

Mehrere Sammlungen gezielt auswählen:

```powershell
node scripts/import-open-recipe-archive.mjs --collections german-kitchen,wiener-kueche,cucina-italiana --limit 500
```

Alle 31 Sammlungen in begrenztem Umfang sichten:

```powershell
node scripts/import-open-recipe-archive.mjs --all --limit 1000
```

Der vollständige Bestand kann technisch in mehreren Läufen verarbeitet werden:

```powershell
node scripts/import-open-recipe-archive.mjs --all --limit 54843
```

`--limit` begrenzt die Gesamtzahl geeigneter Kandidaten; `--per-collection 100` begrenzt zusätzlich die Anzahl je Sammlung. Der Dry-Run benötigt keine Supabase-Zugangsdaten.

### Supabase vorbereiten

Die Migrationen in dieser Reihenfolge ausführen:

1. `supabase/013_recipe_import_candidates.sql`
2. `supabase/014_private_recipe_library.sql`

Der bisherige Kandidatenentwurf wurde auf die freie Migrationsnummer 013 verschoben, weil 012 bereits für `012_apply_all_recipe_instructions.sql` verwendet wird.

Nur für einen tatsächlichen Schreibimport lokal Umgebungsvariablen setzen:

```powershell
$env:SUPABASE_URL = "https://DEIN-PROJEKT.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY = "DEIN-SERVICE-ROLE-KEY"
node scripts/import-open-recipe-archive.mjs --all --limit 1000 --write
```

Den Service-Role-Key niemals in die App oder in GitHub-Dateien eintragen. Der Schreibmodus nutzt ausschließlich die private Prüftabelle. Er veröffentlicht keine Rezepte.

## Weitere geprüfte Quellenansätze

- **Open Recipe Corpus** (https://github.com/Rippy1911/open-recipe-corpus): strukturierte Daten und Übersetzungen, derzeit laut Projektangabe CC BY-SA 4.0. Vorläufig ausgeschlossen, weil unsere Quellenrichtlinie Share-Alike-Lizenzen nicht in den Katalog übernehmen soll.
- **Open Recipes** (https://openrecip.es/): bietet Rezept-Bookmarks, aber keine Zubereitungsanleitungen. Als Entdeckungs-/Quellenindex interessant, nicht als vollständiger Rezeptimport.
- **TheMealDB**: kostenloser Zugang allein reicht nicht als klare Freigabe zur Übernahme und Weiterverwendung der Rezepttexte; daher vorerst nicht eingebunden.
- **Rezeptwebseiten und Blogs**: kein Scraping oder Kopieren ohne klare Erlaubnis. Frei lesbar bedeutet nicht automatisch frei übernehmbar.

## Qualitäts- und Dublettenregeln

Der Import prüft Mindestvollständigkeit (mindestens drei Zutaten und zwei Anweisungsschritte), Pflichtangaben zur Herkunft und erlaubte Lizenzkennzeichnung. Titel und Zutatenfingerprints werden mit dem vorhandenen veröffentlichten Katalog und innerhalb des aktuellen Importlaufs verglichen.

Die Kandidaten bleiben zunächst `review_required` bzw. `duplicate_suspected`. Eine spätere Aufbereitung muss mindestens:
- die Sprache erkennen bzw. verifizieren und ins Deutsche übertragen,
- alte Maße und Zutaten in heutige, nachvollziehbare Mengen überführen,
- fehlende Zubereitungs- und Vorbereitungszeiten sinnvoll ergänzen,
- Lebensmittelsicherheit und heutige Küchengeräte berücksichtigen,
- die Familien- und Alltagstauglichkeit beurteilen,
- Dubletten gegen die gesamte private Sammlung und den bestehenden Katalog prüfen,
- die erforderlichen Quellenhinweise am Rezept erhalten.

Die Wochenplanung darf weiterhin kurze Gerichte bevorzugen (maximal 20 Minuten aktive Vorbereitung); die gesamte Rezeptsammlung ist nicht auf diese Zeitgrenze beschränkt.

## Status und Grenzen

Die technische Pipeline und Tabellenstruktur sind vorbereitet. Es wurde noch kein Supabase-SQL ausgeführt und kein Datensatz in das Supabase-Projekt importiert. Das erfolgt erst nach dem lokalen Dry-Run und der bewussten Entscheidung zum Schreibimport. Ein großer historischer Datensatz bedeutet nicht automatisch tausende sofort verwendbare Familienrezepte: Übersetzung, Modernisierung, Qualität und Rechtefreigabe bleiben getrennte Schritte.
