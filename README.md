# KASKADE

Fallblock-Puzzlespiel für Handy und PC. Reines HTML/CSS/JavaScript, keine Bibliotheken.

## Spielen

- **Online:** die Kaskade-Seite auf claude.ai (Rekorde werden mit dem Konto abgeglichen)
- **Handy-App:** https://maxziderkopf.github.io/kaskade/ im Handy-Browser öffnen und „Zum Startbildschirm hinzufügen“
  (oder „App installieren“). Danach startet sie wie eine App und läuft auch ohne Internet.
- **Offline am PC:** `dist/Kaskade.html` per Doppelklick öffnen

## Aufbau

| Datei | Aufgabe |
|---|---|
| `js/config.js` | Formen, Drehtabellen (SRS), Punkte, Fallkurve, Modi |
| `js/core.js` | Spiellogik ohne Bildschirm: Bewegen, Drehen, Einrasten, Reihen, Punkte, Halten, Rückgängig |
| `js/bot.js` | Computer-Spieler für das Menü und die Tests |
| `js/keys.js` | Tastenbelegung: Aktionen, Standard-Tasten und -Knöpfe, Namen für die Anzeige |
| `js/input.js` | Tastatur und Controller (frei belegbar) mit DAS/ARR, Wischgesten, Bildschirmtasten |
| `js/themes.js` | Die sechs Designs (Farben, Spielfeld, Blockformen, Klangwelt) und die Vorschaubilder |
| `js/scene.js` | Bewegte Hintergründe, eine Szene je Design (Becken, Wolken, Pixel-Stadt, Burg, Synthwave, Weltall) |
| `js/render.js` | Zeichnen auf Canvas, Effekte |
| `js/audio.js` | Klänge und Musik, live erzeugt (Web Audio): Modern, Ruhig, 8-Bit, Mittelalter, Synthwave |
| `js/storage.js` | Einstellungen und Rekorde (Browser + Konto-Abgleich) |
| `js/ui.js` | Bildschirme, Anzeigen, Einstellungen, Layout |
| `js/main.js` | Ablauf: verbindet alles, Spielschleife |
| `sw.js`, `manifest.webmanifest`, `icons/` | Handy-App: Offline-Speicher, App-Name, Symbole |

## Befehle

```
node --test tests/core.test.js     # 27 Tests der Spiellogik
python build.py                    # baut dist/Kaskade.html
```

Lokal testen: `python -m http.server` im Ordner, dann `http://localhost:8000/?stumm` (ohne Ton).

Veröffentlichen (GitHub Pages, Branch `main`): in `sw.js` die Zahl in `CACHE = 'kaskade-vN'` hochzählen,
sonst zeigt die installierte App weiter die alte Fassung. Dann `git add -A`, commit, `git push`.
App-Symbole neu zeichnen: `python tools/icons.py`.

Neues Design: einen Eintrag in `K.THEMES` (themes.js), eine Szene in `SCENES` (scene.js) und einen
`:root[data-theme=…]`-Block mit den Farb- und Schrift-Variablen in `css/style.css`.
