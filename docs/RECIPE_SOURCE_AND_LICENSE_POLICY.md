# Rezeptquellen- und Lizenzrichtlinie

Diese Richtlinie gilt für Rezepttexte, Zutatenlisten, Anleitungen, Übersetzungen,
Bilder und sonstige Inhalte im Familien-Essensplaner.

## Ziel

Der Essensplaner wird zunächst privat genutzt. Die Rezeptsammlung soll möglichst
vielfältig werden. Gleichzeitig bleiben Herkunft, Rechte und Bearbeitungsstatus
jedes externen Rezepts nachvollziehbar, damit eine spätere Freigabe für weitere
Nutzer nicht einen vollständigen Neuaufbau erfordert.

## Verbindliche Grundsätze

- Keine kostenpflichtigen Rezeptdatenbanken, APIs oder Abonnements.
- Keine Inhalte mit NC-/NonCommercial- oder ND-/NoDerivatives-Bedingungen.
- Keine Inhalte mit ungeklärter Herkunft oder unklarer Lizenz.
- Keine Übernahme von Rezepttexten oder Fotos von Webseiten allein deshalb,
  weil sie frei erreichbar sind.
- Bevorzugte Rechtebasis: Public Domain, CC0 und CC BY.
- CC BY wird nur genutzt, wenn Autor, Quelle, Lizenz und erforderlicher
  Attributionshinweis dauerhaft am Rezept gespeichert und bei einer späteren
  Freigabe angezeigt werden können.
- CC BY-SA, GFDL und sonstige Share-Alike-/Copyleft-Lizenzen werden zunächst
  nicht importiert, um zusätzliche Weitergabepflichten zu vermeiden.
- Bilder werden separat geprüft; eine Rezeptlizenz umfasst nicht automatisch
  das dazugehörige Foto.
- Ein Import in die private Prüftabelle ist keine automatische Rechtefreigabe.
  Eine Veröffentlichung oder Weitergabe erfordert eine gesonderte Prüfung.

## Technische Trennung

1. `recipe_import_candidates`: private, nicht veröffentlichte Quellkandidaten.
   Originaltext, Herkunft, Lizenz, Sprache und Dublettenhinweise bleiben erhalten.
2. `private_recipes`: später redaktionell bearbeitete Rezepte des jeweiligen
   Eigentümers. RLS beschränkt den Zugriff derzeit auf diesen Eigentümer.
3. `recipe_catalog`: bestehender gemeinsamer Katalog veröffentlichter Rezepte.

Die Felder `visibility` in `private_recipes` bereiten spätere Freigaben vor,
aktivieren diese aber nicht. Die aktuelle RLS-Regel bleibt eigentümergebunden.
Eine Familien- oder öffentliche Freigabe muss später bewusst mit einer eigenen
Policy und einer passenden redaktionellen/rechtlichen Prüfung umgesetzt werden.

## Veröffentlichungs- und Freigabeprozess

Jeder externe Datensatz muss vor einer Übernahme in den sichtbaren Katalog:
1. eine konkrete Originalquelle und einen Autor bzw. Rechteinhaber haben,
2. eine nachweisbare Lizenz oder einen belastbaren Public-Domain-Status haben,
3. die geplante Nutzung und Bearbeitung erlauben,
4. vollständige Quellen-/Attributionsdaten besitzen, soweit vorgeschrieben,
5. inhaltlich auf Zutaten, Mengen, Zubereitung und Alltagstauglichkeit geprüft sein,
6. auf Titel- und Zutaten-Dubletten geprüft sein.

Neue externe Rezepte starten immer unveröffentlicht und mit
`rights_status=review_required`. Erst nach manueller Rechte- und
Qualitätsprüfung dürfen sie in den sichtbaren Katalog übernommen werden.
Der bisherige Rezeptbestand bleibt davon unberührt.

## Quelle: Open Recipe Archive

Repository: https://github.com/AdamBouhmad/open-recipe-archive  
Sammlungsindex: https://github.com/AdamBouhmad/open-recipe-archive/blob/main/index/collections.json

Das Projekt weist derzeit 54.843 historische Rezepte in 31 Sammlungen aus.
Der Importer akzeptiert nur Datensätze, deren einzelne Lizenz explizit
`public-domain`, `cc0-1.0` oder eine unterstützte CC-BY-Version ist.
Datensätze mit fehlender Lizenz, NC, ND, CC BY-SA oder anderer nicht
freigegebener Lizenz werden ausgeschlossen. Die Lizenzangabe des Repository-
Codes wird nicht als Lizenz für Rezepttexte behandelt.

Die Sammlungen umfassen unter anderem Deutschland, Österreich, Italien,
Frankreich, Spanien, Polen, Mexiko, Indien, China, Japan und Skandinavien.
Es handelt sich um historische Kochbücher. Viele Texte sind nicht deutsch,
verwenden alte Maße oder enthalten keine modernen Zeit-/Portionsangaben.
Daher bleiben alle importierten Datensätze Prüfkandidaten; Übersetzung,
Modernisierung und Rechtefreigabe erfolgen getrennt.

Der Importer ist `scripts/import-open-recipe-archive.mjs`. Er schreibt nur mit
explizitem `--write` und ausschließlich in `recipe_import_candidates`.
Die SQL-Migrationen sind `013_recipe_import_candidates.sql` und
`014_private_recipe_library.sql`.

## Weitere geprüfte Quellenansätze

- **Open Recipe Corpus** (https://github.com/Rippy1911/open-recipe-corpus):
  strukturierte Daten mit CC BY-SA 4.0. Vorläufig ausgeschlossen, da unsere
  Richtlinie Share-Alike-Lizenzen nicht übernehmen soll.
- **Open Recipes** (https://openrecip.es/): Rezept-Bookmarks ohne
  Zubereitungsanleitungen. Als Quellen-/Entdeckungsindex interessant, aber kein
  vollständiger Rezeptimport.
- **TheMealDB**: kostenloser Zugang allein reicht nicht als klare Freigabe zur
  Übernahme und Weiterverwendung der Rezepttexte; daher vorerst nicht eingebunden.
- **Rezeptwebseiten und Blogs**: kein Scraping oder Kopieren ohne klare Erlaubnis.

## Vorbehalt

Diese technische Richtlinie ist eine konservative Produktentscheidung und keine
Rechtsberatung. Vor einer späteren öffentlichen oder kommerziellen Freigabe ist
eine Prüfung der konkreten Datensätze, Quellen, Bearbeitungen und
Attributionspflichten erforderlich.
