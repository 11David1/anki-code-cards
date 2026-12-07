"""Baut aus den Kartentypen + einer YAML-Datei mit Karten ein Anki-Paket (.apkg).

    pip install genanki pyyaml
    python build.py                          # Beispielkarten -> dist/Code-Kartentypen.apkg
    python build.py meine_karten.yaml        # eigene Karten
"""
import hashlib
import html
import pathlib
import sys

import genanki
import yaml

# ---------------------------------------------------------------- Einstellungen
THEME = "dracula"            # Farbschema, siehe vendor/codemirror/theme/ (Dateiname ohne .css)
DECK_NAME = "Code-Karten"    # Name des Stapels in Anki
OUTPUT = "dist/Code-Kartentypen.apkg"
# -----------------------------------------------------------------------------

ROOT = pathlib.Path(__file__).parent
V = ROOT / "vendor" / "codemirror"
T = ROOT / "kartentypen"
MEDIA = "_codekarten_cm.js"   # Unterstrich: Anki löscht die Datei nicht als "unbenutzt"

MODES = ["javascript", "python", "shell", "clike", "sql", "xml", "css", "htmlmixed"]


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
    return tpl.replace("__THEME__", THEME).replace("__MEDIA__", MEDIA)


code_css = read(V / "codemirror.css") + read(V / "theme" / f"{THEME}.css") + read(T / "code" / "style.css")

CODE_MODEL = genanki.Model(
    1839201001, "Code tippen",
    fields=[{"name": "Frage"}, {"name": "Code"}, {"name": "Sprache"}],
    templates=[{"name": "Code tippen",
                "qfmt": fill(read(T / "code" / "front.html")),
                "afmt": fill(read(T / "code" / "back.html"))}],
    css=code_css)

CMD_MODEL = genanki.Model(
    1839201002, "Befehl tippen",
    fields=[{"name": "Aufgabe"}, {"name": "Befehl"}, {"name": "Erklaerung"}, {"name": "Bereich"}],
    templates=[
        {"name": "Aufgabe → Befehl",
         "qfmt": read(T / "befehl" / "front.html"), "afmt": read(T / "befehl" / "back.html")},
        {"name": "Befehl → Bedeutung",
         "qfmt": read(T / "befehl" / "reverse_front.html"), "afmt": read(T / "befehl" / "reverse_back.html")},
    ],
    css=read(T / "befehl" / "style.css"))


def code_field(code):
    """Code als Anki-Feld: HTML-escaped, Zeilenumbrüche als <br>, Einrückung bleibt erhalten."""
    lines = code.rstrip("\n").split("\n")
    return "<br>".join(html.escape(l, quote=False).replace(" ", "&nbsp;") for l in lines)


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else ROOT / "beispiele" / "beispiel.yaml"
    data = yaml.safe_load(read(src))
    deck = genanki.Deck(int(hashlib.md5(DECK_NAME.encode()).hexdigest()[:8], 16), DECK_NAME)

    for k in data.get("code", []):
        deck.add_note(genanki.Note(
            model=CODE_MODEL,
            fields=[k["frage"], code_field(k["code"]), k.get("sprache", "python")],
            guid=genanki.guid_for("code", k["frage"])))

    for k in data.get("befehle", []):
        befehl = " || ".join(k["befehl"]) if isinstance(k["befehl"], list) else k["befehl"]
        deck.add_note(genanki.Note(
            model=CMD_MODEL,
            fields=[k["aufgabe"], html.escape(befehl, quote=False), k.get("erklaerung", ""), k.get("bereich", "")],
            guid=genanki.guid_for("cmd", k["aufgabe"])))

    pkg = genanki.Package(deck)
    pkg.media_files = [bundle_js()]
    pkg.write_to_file(ROOT / OUTPUT)
    print(f"{OUTPUT}: {len(deck.notes)} Notizen")


if __name__ == "__main__":
    main()
