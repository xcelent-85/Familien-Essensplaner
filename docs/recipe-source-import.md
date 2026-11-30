# Externe Rezeptquellen – kontrollierter Import

## Erste Quelle: Open Recipe Archive

Projekt: https://github.com/AdamBouhmad/open-recipe-archive  
Bestandsindex: https://github.com/AdamBouhmad/open-recipe-archive/blob/main/index/collections.json  
Deutsche Sammlung: 1.134 historische Rezepte (Volks-Kochbuch und Süddeutsches Kochbuch)  
Wiener Sammlung: 3.072 historische Rezepte

Die Projektbeschreibung bezeichnet den historischen Korpus standardmäßig als Public Domain, sofern ein Datensatz nicht ausdrücklich anders gekennzeichnet ist. Der Import übernimmt die Lizenzangabe jedes einzelnen Datensatzes und speichert Quellenautor, Ursprungswerk, Jahr und Quell-URL. Die technische Lizenzangabe wird nicht als automatische juristische Freigabe behandelt.

**Wichtig:** Das Archiv enthält historische Rezepte. Zutaten, Maße, Zubereitung, Sprache und Lebensmittelsicherheit können veraltet sein. Der Import erzeugt deshalb ausschließlich private Prüfkandidaten. Er veröffentlicht niemals automatisch in `recipe_catalog`.

## Testlauf

Node.js 18 oder neuer ist erforderlich. Im Projektordner:

```powershell
node scripts/import-open-recipe-archive.mjs --collection german-kitchen --limit 25
```

Der Standard ist ein Dry-Run. Er lädt die Quelle, prüft Mindestvollständigkeit und vergleicht Kandidaten untereinander. Im Schreibmodus werden zusätzlich Titel und Zutatenfingerprints mit dem veröffentlichten Rezeptkatalog verglichen. Beim Dry-Run wird kein Supabase-Zugriff benötigt.

## Import in die private Prüftabelle

Zuerst die SQL-Datei `supabase/012_recipe_import_candidates.sql` im Supabase SQL Editor ausführen. Anschließend lokal Umgebungsvariablen setzen:

```powershell
$env:SUPABASE_URL = "https://DEIN-PROJEKT.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY = "DEIN-SERVICE-ROLE-KEY"
node scripts/import-open-recipe-archive.mjs --collection german-kitchen --limit 25 --write
```

Den Service-Role-Key niemals in die App, in GitHub-Dateien oder in Screenshots einfügen. Der Import schreibt ausschließlich in `recipe_import_candidates`. Neue Kandidaten stehen auf `review_required`; vermutete Dubletten auf `duplicate_suspected`. Rechtefreigabe und Veröffentlichung bleiben getrennte manuelle Schritte.

Weitere Sammlungen können mit `--collection wiener-kueche`, `--collection cucina-italiana` usw. getestet werden. Die Sammlungsliste ist im oben verlinkten Index dokumentiert.

## Nächster Schritt

Nach erfolgreichem Dry-Run prüfen wir die ersten Kandidaten auf deutsche Verständlichkeit, Familien-Eignung, realistische Mengen und Dubletten. Erst danach wird die Importpipeline um geprüfte Übersetzung/Überarbeitung und eine explizite Freigabe in den gemeinsamen Rezeptkatalog erweitert.
