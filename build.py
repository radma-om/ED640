"""Regenerate slides.js from slides.json.

slides.json is the editable source. slides.js wraps the same data so the deck
also opens straight from disk (file://) with no server and no internet.

    python build.py
"""
import json
import pathlib

root = pathlib.Path(__file__).parent
data = json.loads((root / "slides.json").read_text(encoding="utf-8"))
js = "/* Generated from slides.json by build.py - edit slides.json, then run: python build.py */\nwindow.DECK_DATA = "
js += json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
(root / "slides.js").write_text(js, encoding="utf-8")
print(f"slides.js written: {len(data['slides'])} slides")
