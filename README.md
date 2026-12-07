# Anki Code-Karten

Zwei Anki-Kartentypen zum Lernen von Code und Terminal-Befehlen. Statt die Antwort nur aufzudecken, **tippst du den Code selbst** und bekommst einen Vergleich Zeile für Zeile.

![Vorschau](docs/vorschau.png)

## Kartentypen

**Code tippen**: für Funktionen und Algorithmen
- Editor mit Syntax-Highlighting, Zeilennummern und Auto-Einrückung (CodeMirror)
- Rückseite: Vergleich Zeile für Zeile (rot = falsch, grün = so wäre es richtig, gelb = zusätzlich), falsche Zeichen sind markiert
- Tolerant: Einrückungsbreite (2 oder 4 Leerzeichen), Leerzeichen in der Zeile, `'` vs. `"`, `!=` vs. `!==`, `;` am Zeilenende
- Sprachen: Python, JavaScript/TypeScript, Java, C, C++, C#, SQL, HTML, CSS, Bash
- Tab = einrücken, Shift+Tab = ausrücken, Strg+Enter = umdrehen

**Befehl tippen**: für einzeilige Befehle (Git, Linux, …)
- Terminal-Eingabezeile, Enter prüft
- Mehrere richtige Varianten möglich (z. B. `git add .` oder `git add -A`)
- Erzeugt **zwei Karten** pro Notiz: Aufgabe → Befehl und Befehl → Bedeutung

## Schnellstart

1. [`dist/Code-Kartentypen.apkg`](dist/Code-Kartentypen.apkg) herunterladen
2. In Anki: **Datei → Importieren** (oder Doppelklick)
3. Fertig. Die Kartentypen „Code tippen“ und „Befehl tippen“ sind jetzt unter **Hinzufügen** auswählbar. Den Beispielstapel kannst du danach löschen.

Funktioniert in Anki Desktop und AnkiDroid, weil der Editor in der Datei steckt und kein Internet braucht.

## Eigene Karten anlegen

### Variante A: direkt in Anki

**Hinzufügen** → Typ „Code tippen“:

| Feld | Inhalt |
|---|---|
| Frage | z. B. `Fakultät rekursiv` |
| Code | die Lösung |
| Sprache | `python`, `js`, `java`, `bash`, … |

> **Tipp für Einrückung:** Leerzeichen am Zeilenanfang gehen im Anki-Editor manchmal verloren. Dann mit **Strg+Shift+X** den HTML-Editor öffnen und `&nbsp;` für Leerzeichen und `<br>` für Zeilenumbrüche verwenden.

### Variante B: als YAML-Datei (bequemer bei vielen Karten)

```bash
pip install genanki pyyaml
python build.py meine_karten.yaml
```

Aufbau: siehe [`beispiele/beispiel.yaml`](beispiele/beispiel.yaml). Das Ergebnis liegt in `dist/`.

## Design anpassen

### In Anki (ohne Programmieren)
**Extras → Notiztypen → „Code tippen“ → Karten…**
- **Styling**: Farben, Schriftgrößen, Abstände (CSS)
- **Vorderseite / Rückseite**: Aufbau und Texte

### Im Repo
| Was | Wo |
|---|---|
| Farbschema des Editors | `THEME` in `build.py` |
| Aussehen (CSS) | `kartentypen/code/style.css`, `kartentypen/befehl/style.css` |
| Aufbau Vorder-/Rückseite | `kartentypen/*/front.html`, `back.html` |
| Stapelname | `DECK_NAME` in `build.py` |

Verfügbare Farbschemata (Auswahl): `dracula`, `monokai`, `material-darker`, `nord`, `gruvbox-dark`, `solarized`, `eclipse` (hell), `idea` (hell), `ayu-dark`, `oceanic-next`. Alle findest du in `vendor/codemirror/theme/`.

Nach Änderungen `python build.py` ausführen und die neue `.apkg` importieren. Wenn Anki die alte Vorlage behält, vorher den Notiztyp löschen.

## Wie es funktioniert

- Anki-Kartenvorlagen dürfen HTML **und JavaScript** enthalten. Die Vorderseite ersetzt ein Textfeld durch den CodeMirror-Editor und speichert die Eingabe in `sessionStorage`.
- Die Rückseite liest die Eingabe, normalisiert beide Seiten und vergleicht sie per **LCS** (Longest Common Subsequence, dasselbe Prinzip wie `git diff`). Bei falschen Zeilen läuft dasselbe auf Zeichenebene.
- CodeMirror liegt als Mediendatei `_codekarten_cm.js` im Paket. Der Unterstrich verhindert, dass Anki sie als „unbenutzt“ löscht.

## Hinweise

- Der Vergleich ist textbasiert: Eine **andere, aber richtige** Lösung wird als falsch angezeigt. Dann einfach das Feld „Code“ auf die eigene Lösung ändern.
- Getestet mit Anki Desktop. AnkiDroid sollte funktionieren, AnkiMobile (iOS) ist ungetestet.

## Lizenz

MIT, siehe [`LICENSE`](LICENSE). Enthält [CodeMirror 5](https://codemirror.net/5/) (MIT, siehe `vendor/codemirror/LICENSE`).
