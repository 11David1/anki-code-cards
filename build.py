"""Builds an Anki package (.apkg) from the card types + a YAML file with cards.

    pip install genanki pyyaml
    python build.py                          # example cards -> dist/Code-Card-Types.apkg
    python build.py my_cards.yaml            # your own cards
"""
import hashlib
import html
import pathlib
import sys

import genanki
import yaml

# ---------------------------------------------------------------- Settings
THEME = "dracula"            # color scheme, see vendor/codemirror/theme/ (file name without .css)
DECK_NAME = "Code Cards"     # name of the deck in Anki
OUTPUT = "dist/Code-Card-Types.apkg"
# -----------------------------------------------------------------------------

ROOT = pathlib.Path(__file__).parent
V = ROOT / "vendor" / "codemirror"
T = ROOT / "cardtypes"
MEDIA = "_codecards_cm.js"   # leading underscore: Anki won't delete the file as "unused"

MODES = ["javascript", "python", "shell", "clike", "sql", "xml", "css", "htmlmixed"]

# YAML files from v1.0.0 used German keys; they are still accepted.
LEGACY_KEYS = {"commands": "befehle", "question": "frage", "language": "sprache",
               "task": "aufgabe", "command": "befehl", "explanation": "erklaerung", "category": "bereich"}


def get(d, key, default=None):
    return d.get(key, d.get(LEGACY_KEYS.get(key, key), default))


def read(p):
    return pathlib.Path(p).read_text(encoding="utf-8")


def bundle_js():
    parts = [read(V / "codemirror.js")] + [read(V / "mode" / f"{m}.js") for m in MODES]
    parts.append(read(V / "matchbrackets.js"))
    out = ROOT / "dist" / MEDIA
    out.parent.mkdir(exist_ok=True)
    out.write_text("\n;\n".join(parts), encoding="utf-8")
    return str(out)


def fill(tpl):
    return (tpl.replace("__THEME__", THEME).replace("__MEDIA__", MEDIA)
            .replace("__NAMES_JS__", read(T / "code" / "names.js")))


code_css = read(V / "codemirror.css") + read(V / "theme" / f"{THEME}.css") + read(T / "code" / "style.css")

CODE_MODEL = genanki.Model(
    1839201011, "Type the Code",
    fields=[{"name": "Question"}, {"name": "Code"}, {"name": "Language"}],
    templates=[{"name": "Type the Code",
                "qfmt": fill(read(T / "code" / "front.html")),
                "afmt": fill(read(T / "code" / "back.html"))}],
    css=code_css)

CMD_MODEL = genanki.Model(
    1839201012, "Type the Command",
    fields=[{"name": "Task"}, {"name": "Command"}, {"name": "Explanation"}, {"name": "Category"}],
    templates=[
        {"name": "Task → Command",
         "qfmt": read(T / "command" / "front.html"), "afmt": read(T / "command" / "back.html")},
        {"name": "Command → Meaning",
         "qfmt": read(T / "command" / "reverse_front.html"), "afmt": read(T / "command" / "reverse_back.html")},
    ],
    css=read(T / "command" / "style.css"))


def code_field(code):
    """Code as an Anki field: HTML-escaped, line breaks as <br>, indentation preserved."""
    lines = code.rstrip("\n").split("\n")
    return "<br>".join(html.escape(l, quote=False).replace(" ", "&nbsp;") for l in lines)


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else ROOT / "examples" / "example.yaml"
    data = yaml.safe_load(read(src))
    deck = genanki.Deck(int(hashlib.md5(DECK_NAME.encode()).hexdigest()[:8], 16), DECK_NAME)

    for c in get(data, "code", []):
        question = get(c, "question")
        deck.add_note(genanki.Note(
            model=CODE_MODEL,
            fields=[question, code_field(c["code"]), get(c, "language", "python")],
            guid=genanki.guid_for("code", question)))

    for c in get(data, "commands", []):
        task, command = get(c, "task"), get(c, "command")
        if isinstance(command, list):
            command = " || ".join(command)
        deck.add_note(genanki.Note(
            model=CMD_MODEL,
            fields=[task, html.escape(command, quote=False), get(c, "explanation", ""), get(c, "category", "")],
            guid=genanki.guid_for("cmd", task)))

    pkg = genanki.Package(deck)
    pkg.media_files = [bundle_js()]
    pkg.write_to_file(ROOT / OUTPUT)
    print(f"{OUTPUT}: {len(deck.notes)} notes")


if __name__ == "__main__":
    main()
