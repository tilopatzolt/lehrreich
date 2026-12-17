# Hinweise für Claude

## Zusammenarbeit mit Tilo

- Tilo ist Einsteiger bei GitHub und Claude Code. Erklärungen auf Deutsch, einfach und ohne
  Fachsprache; Fachbegriffe beim ersten Mal kurz erklären. Schritte zum Klicken als nummerierte
  Liste.
- Änderungen kommen als Pull Request. Tilo übernimmt sie selbst per **Merge pull request →
  Confirm merge**. Danach prüfen, ob der Workflow grün ist, und sagen, was Tilo in der App tun
  muss (meist: App neu öffnen, **Mehr → Neue Karten abrufen**).
- Geld: möglichst nichts ausgeben, höchstens kleine Beträge. Kostenlose Dienste bevorzugen.
- Schlüssel (GitHub-Token, API-Key) nie in den Chat schreiben lassen.

## Wissenstrainer (`wissenstrainer/`)

Lernkarten-App fürs Handy: Dokumente in einem Ordner → Claude macht Karten → in der App sichten
und lernen. Ausführliche Anleitung für Tilo: `wissenstrainer/README.md`.

**Aufbau**
- `app/` – App ohne Build-Schritt (HTML, CSS, JavaScript), läuft auf GitHub Pages unter
  <https://tilopatzolt.github.io/lehrreich/>. Lernstand liegt nur im Browser (localStorage).
- `pipeline/extract.py` – macht aus Dokumenten Karten (Claude-API) und sucht Bilder
  (Openverse, Wikimedia Commons; Claude wählt das passendste). Ein Unterordner = ein Paket.
- `oeffentlich/` – öffentliche Dokumente → `app/data/pakete/`.
- Private Ablage: eigenes privates Repo `tilopatzolt/wissenstrainer-privat` (`privat/` →
  `karten/`). Dessen Workflow holt `pipeline/` aus diesem Repo (main). Vorlage dafür in
  `privat-vorlage/`; Änderungen am Workflow in beiden Repos nachziehen.
- Workflows: `.github/workflows/wissenstrainer.yml` (öffentlich + Veröffentlichung der App) und
  `wissenstrainer-privat.yml` im privaten Repo. Optionen beim manuellen Start: fehlgeschlagene
  Dokumente erneut, alles neu auswerten (Lernstand der Karten geht verloren), Bilder neu suchen.
- `cowork/wissenstrainer-uebergabe/` – Skill für Claude Cowork: Recherche → Übergabe-Dokument
  (Tilo recherchiert meist in Cowork). Nach Änderungen die ZIP daneben neu packen.
- `design/ELEMENTE.md` – Liste aller Bausteine mit Design-Stand; bei jeder sichtbaren Änderung
  mitpflegen. Design-Vorlage aus Google Stitch in `design/stitch/`.

**Bei Änderungen an der App beachten**
- `APP_VERSION` in `app/app.js` hochzählen (wird unter „Mehr“ angezeigt) und `VERSION` in
  `app/sw.js` erhöhen, sonst sieht Tilo die alte Fassung.
- Neue Icons `ms("…")` auch in die `icon_names=`-Liste in `app/index.html` eintragen
  (alphabetisch), sonst erscheint nur der Name als Text.
- Vor dem Pull Request im Browser testen (Playwright/Chromium, Handygröße 390×844).
- Tilos echter Lernstand hängt an den Karten-IDs: nicht ohne Rückfrage neu auswerten.

**Stand und offene Wünsche**: siehe ❓-Einträge in `design/ELEMENTE.md`.

## Wissenstrainer v2 (`wissenstrainer-v2/`)

Neu aufgebaute zweite Version, läuft unter `/v2/` neben der ersten (die bleibt unverändert).
Anleitung: `wissenstrainer-v2/README.md`.

- Vorgaben in `wissenstrainer-v2/design/`: `DESIGN.md` vor `08 Stil-Vorgabe.md` vor
  `05 Skizzen Aufbau.html`; `01` ist älter, gilt nur, wo nichts Neueres steht. Verbotsliste in
  `01` Teil B und `DESIGN.md` Abschnitt 12 beachten; nichts hinzufügen, was dort nicht steht.
- Farben nur als Variablen im Block oben in `styles.css`; Schatten nur über `--schein-`Variablen;
  Schrift nur Jost (liegt in `fonts/`), Icons Phosphor als Inline-SVG.
- Eigene Speicherschlüssel `wt2.…` und eigener Service Worker (Cache `wt2-…`). Daten der ersten
  Version nie ändern; gelesen werden `wt.v1`/`wt.github` nur beim Verbinden, um Schlüssel und
  Lernstand auf Wunsch zu übernehmen (`github.js`).
- Bereiche: `bereiche.json` im privaten Repo (Bereiche mit Basispaket, Zuordnung Paket → Bereich);
  Pakete und Ordner bleiben im Format der ersten Version, die Auswertung ist unverändert.
  Sammelbereich `bildungsreise` („Bildungsreise“, Boot am Steg) sammelt Pakete ohne Zuordnung und
  alle Bereiche ohne Bauplatz; Bauplätze fest je Bereich in `KARTEN_PLAETZE` (`app.js`).
- Bilder: nur über `bildpfad()` in `app.js`; Dateien in `img/` nach `design/13 Bildliste.md`.
- Tägliche Erinnerung: `pipeline/erinnerung.py` + Workflow `erinnerung.yml` im privaten Repo
  (Vorlage in `privat-vorlage/`), Dateien in `erinnerung/` (vapid.json bleibt privat,
  schluessel-oeffentlich.json, abos.json, stand.json); in der App `zeigeErinnerung()` und der
  `push`-Handler in `sw.js`.
- Lernbox (Fach 0–6) und Abgleich zwischen Geräten in `kern.js` (`bewerten`, `standZusammenfuehren`);
  Lernstand liegt zusätzlich in `lernstand/v2.json` im privaten Repo, je Karte gewinnt der spätere
  Zeitpunkt `t` (gesetzt über `geaendert()` in `daten.js` – bei jeder neuen Änderungsstelle mitsetzen).
- Bildkarten (Foto vorne, Text hinten): `bildkarten/<paket>.json` + `bildkarten/bilder/<karte>.jpg` im
  privaten Repo, schreibt nur die App (`github.js`); Fotos holt `privatBildUrl()` mit Schlüssel und
  speichert sie im Cache `wt2bild`. Bildkarten-Pakete nie teilen oder veröffentlichen.
- Bei Änderungen `APP_STAND` in `app.js` und `VERSION` in `sw.js` erhöhen.
- Logik-Tests: `node wissenstrainer-v2/test/kern.test.mjs` und `test/github.test.mjs`.
