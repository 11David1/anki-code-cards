# Anki Code Cards

Two Anki card types for learning code and terminal commands. Instead of just revealing the answer, **you type the code yourself** and get a line-by-line comparison.

![Preview](docs/preview.png)

## Card types

**Type the Code**: for functions and algorithms
- Editor with syntax highlighting, line numbers and auto-indent (CodeMirror)
- Back side: line-by-line comparison (red = wrong, green = correct version, yellow = extra), wrong characters are highlighted
- Forgiving: indentation width (2 or 4 spaces), spaces within a line, `'` vs. `"`, `!=` vs. `!==`, `;` at the end of a line
- Optional **Ignore names**: your own names for functions, parameters and variables don't count as errors (`def tax(price)` = `def vat(gross)`), but builtins like `round` or `len` still have to be right. The setting is remembered.
- Languages: Python, JavaScript/TypeScript, Java, C, C++, C#, SQL, HTML, CSS, Bash
- Tab = indent, Shift+Tab = outdent, Ctrl+Enter = flip the card

**Type the Command**: for single-line commands (Git, Linux, …)
- Terminal input line, Enter checks your answer
- Multiple correct variants possible (e.g. `git add .` or `git add -A`)
- Creates **two cards** per note: task → command and command → meaning

## Quick start

1. Download [`dist/Code-Card-Types.apkg`](dist/Code-Card-Types.apkg)
2. In Anki: **File → Import** (or double-click the file)
3. Done. The note types "Type the Code" and "Type the Command" can now be selected under **Add**. You can delete the example deck afterwards.

Works in Anki Desktop and AnkiDroid, because the editor is bundled in the file and needs no internet connection.

## Creating your own cards

### Option A: directly in Anki

**Add** → type "Type the Code":

| Field | Content |
|---|---|
| Question | e.g. `Recursive factorial` |
| Code | the solution |
| Language | `python`, `js`, `java`, `bash`, … |

> **Indentation tip:** Leading spaces sometimes get lost in the Anki editor. In that case open the HTML editor with **Ctrl+Shift+X** and use `&nbsp;` for spaces and `<br>` for line breaks.

### Option B: as a YAML file (easier for many cards)

```bash
pip install genanki pyyaml
python build.py my_cards.yaml
```

Structure: see [`examples/example.yaml`](examples/example.yaml). The result is written to `dist/`.

## Customizing the design

### In Anki (no programming)
**Tools → Manage Note Types → "Type the Code" → Cards…**
- **Styling**: colors, font sizes, spacing (CSS)
- **Front / Back Template**: layout and texts

### In the repo
| What | Where |
|---|---|
| Editor color scheme | `THEME` in `build.py` |
| Appearance (CSS) | `cardtypes/code/style.css`, `cardtypes/command/style.css` |
| Front/back layout | `cardtypes/*/front.html`, `back.html` |
| Deck name | `DECK_NAME` in `build.py` |

Available color schemes (selection): `dracula`, `monokai`, `material-darker`, `nord`, `gruvbox-dark`, `solarized`, `eclipse` (light), `idea` (light), `ayu-dark`, `oceanic-next`. You can find all of them in `vendor/codemirror/theme/`.

After making changes, run `python build.py` and import the new `.apkg`. If Anki keeps the old template, delete the note type first.

## How it works

- Anki card templates may contain HTML **and JavaScript**. The front side replaces a text field with the CodeMirror editor and stores the input in `sessionStorage`.
- The back side reads the input, normalizes both sides and compares them using **LCS** (longest common subsequence, the same principle as `git diff`). For wrong lines, the same is done at character level.
- CodeMirror is included in the package as the media file `_codecards_cm.js`. The leading underscore prevents Anki from deleting it as "unused".

## Notes

- The comparison is text-based: a **different but correct** solution is shown as wrong. "Ignore names" covers renamed variables and functions; for a different approach, simply change the "Code" field to your own solution.
- "Ignore names" replaces every name that isn't a keyword or builtin with the same placeholder, line by line. A typo or a different order only affects its own line, but it also can't catch a mixed-up or misspelled variable name (`nett0` instead of `netto`, `a - b` instead of `b - a`). Turn it off when you want to check names exactly.
- Tested with Anki Desktop. AnkiDroid should work, AnkiMobile (iOS) is untested.

## Upgrading from v1.0.0 (German version)

Since v2.0.0 everything is in English, including the note type and field names. The English note types are new, so importing the new package does not touch your existing cards: they stay on the old German note types ("Code tippen", "Befehl tippen"), which keep working. YAML files with the old German keys (`frage`, `sprache`, `befehle`, `aufgabe`, …) are still accepted by `build.py`.

## License

MIT, see [`LICENSE`](LICENSE). Includes [CodeMirror 5](https://codemirror.net/5/) (MIT, see `vendor/codemirror/LICENSE`).
