#!/usr/bin/env python3
"""Build small, self-hosted subsets of Shippori Mincho. Adapted from Engawa.

The serif face is used only for Tsugite's own fixed text: headings and
prompts. Visitor writing uses the system font. So we
keep only the characters that appear in the UI strings and prompts, which
turns several megabytes of Japanese font into a few tens of kilobytes.

Run after adding or changing UI strings or prompts:

    pip install fonttools brotli
    npm run fonts

The test suite fails if any UI or prompt character is missing from the subset.
"""
import json
import pathlib
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "fonts"
CACHE = ROOT / "node_modules" / ".cache" / "tsugite-fonts"
# Pinned commit of github.com/google/fonts so builds are reproducible.
SOURCE = "https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/shipporimincho/"
WEIGHTS = {400: "ShipporiMincho-Regular.ttf", 600: "ShipporiMincho-SemiBold.ttf"}


def text_sources():
    yield from sorted((ROOT / "src" / "i18n").glob("*.js"))
    for name in ("prompts.json", "verse-tiles.json", "verse-cards.json", "fables.json"):
        yield ROOT / "public" / "data" / name


def characters():
    chars = {chr(c) for c in range(0x20, 0x7F)}  # printable ASCII
    chars |= set("…‘’“”–—·、。「」『』（）！？：・ー〜＋")
    # Every hiragana and katakana, so verses and their readings in kana (PHASE2.md §7) stay in one face.
    chars |= {chr(c) for c in range(0x3041, 0x3097)} | {chr(c) for c in range(0x30A1, 0x30FB)}
    for path in text_sources():
        chars |= set(path.read_text(encoding="utf-8"))
    return {c for c in chars if not c.isspace() or c == " "}


def fetch(name):
    CACHE.mkdir(parents=True, exist_ok=True)
    target = CACHE / name
    if not target.exists():
        print(f"downloading {name}")
        urllib.request.urlretrieve(SOURCE + name, target)
    return target


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    wanted = characters()
    covered = None
    for weight, name in WEIGHTS.items():
        font = TTFont(fetch(name))
        options = subset.Options()
        options.flavor = "woff2"
        options.layout_features = ["kern", "liga", "palt"]  # keep proportional kana spacing
        options.name_IDs = ["*"]  # keep copyright and license names (OFL)
        subsetter = subset.Subsetter(options)
        subsetter.populate(text="".join(sorted(wanted)))
        subsetter.subset(font)
        out = OUT / f"shippori-mincho-{weight}.woff2"
        font.flavor = "woff2"
        font.save(out)
        cmap = {chr(c) for c in font.getBestCmap()}
        covered = cmap if covered is None else covered & cmap
        print(f"{out.relative_to(ROOT)}: {out.stat().st_size // 1024} KiB, {len(cmap)} characters")
    missing = sorted(wanted - covered - {" "})
    if missing:
        print("not in the font (system serif will be used):", "".join(missing))
    (OUT / "glyphs.json").write_text(
        json.dumps({"covered": "".join(sorted(covered)), "missingFromFont": "".join(missing)}, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    license_path = OUT / "OFL.txt"
    if not license_path.exists():
        urllib.request.urlretrieve(SOURCE + "OFL.txt", license_path)


if __name__ == "__main__":
    main()
