"""Writes project/tokens.json and project/tokens.css from tokens_src.py, then checks contrast.
Usage: python3 -I design/design-system/build/build.py"""
import json, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import tokens_src as T  # noqa: E402

OUT = HERE.parent / "project"


def tok(entries):
    return [{"name": n, "value": v, "usage": u} for n, v, u in entries]


tokens = {
    "name": T.TITLE,
    "version": 1,
    "color": {"themes": [{"id": "jour", "name": "Jour"}], "tokens": tok(T.COLORS)},
    "type": {"fonts": [], "families": T.FAMILIES, "groups": T.TYPE_GROUPS},
    "spacing": {"tokens": tok(T.SPACING)},
    "radius": {"tokens": tok(T.RADIUS)},
    "shadow": {"tokens": tok(T.SHADOW)},
    "size": {"tokens": tok(T.SIZE)},
}
(OUT / "tokens.json").write_text(json.dumps(tokens, ensure_ascii=False, indent=1) + "\n")

lines = [f"/* {T.TITLE} — generated from tokens.json */", ':root, [data-theme="jour"] {']
lines += [f"  --{n}: {v};" for n, v, _ in T.COLORS]
lines += [f"  --{n}: {v};" for n, v, _ in T.SHADOW]
lines.append("}")
lines.append(":root {")
for fam in (T.SPACING, T.RADIUS, T.SIZE):
    lines += [f"  --{n}: {v};" for n, v, _ in fam]
lines += [f"  --font-{k}: {v};" for k, v in T.FAMILIES.items()]
lines.append("}")
for g in T.TYPE_GROUPS:
    for s in g["styles"]:
        fam = s.get("family", g["family"])
        decl = [f"font-family: var(--font-{fam})", f"font-size: {s['fontSize']}",
                f"line-height: {s['lineHeight']}", f"font-weight: {s['fontWeight']}"]
        if "letterSpacing" in s:
            decl.append(f"letter-spacing: {s['letterSpacing']}")
            decl.append("text-transform: uppercase")
        lines.append(f".{s['name']} {{ " + "; ".join(decl) + "; }")
(OUT / "tokens.css").write_text("\n".join(lines) + "\n")

# ---- contrast check (WCAG 2) on the pairs the usage notes promise
C = {n: v for n, v, _ in T.COLORS}


def lum(h):
    h = h.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def ratio(a, b):
    la, lb = lum(C.get(a, a)), lum(C.get(b, b))
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


PAIRS = [(t, g) for t in ("ink", "ink-strong", "ink-muted") for g in ("page", "surface", "surface-raised")]
PAIRS += [("ink", "tan"), ("ink-strong", "tan"), ("danger-ink", "tan"), ("danger-ink", "surface"),
          ("ink-deep", "action"), ("ink-deep", "tag"), ("ink-deep", "highlight"), ("ink-strong", "highlight"),
          ("on-buy", "buy"), ("buy", "surface"), ("on-night", "night"), ("on-mint", "mint"),
          ("ink-deep", "rarity-legendary")]
PAIRS += [(f"on-app-{a}", f"app-{a}") for a in ("accueil", "programme", "videotheque", "cinema", "moi")]
PAIRS += [(f"genre-{g[0].lower()}-ink", f"genre-{g[0].lower()}") for g in T.GENRES]
bad = 0
for t, g in PAIRS:
    r = ratio(t, g)
    flag = "" if r >= 4.5 else "  < 4.5"
    bad += bool(flag)
    print(f"{t:22s} on {g:18s} {r:5.2f}{flag}")
print("tokens:", len(T.COLORS), "colors ·", "failing pairs:", bad)

# ---- components/bundle.css = fonts + base rules + generated modifiers
gen = ["", "/* ---------- Générés depuis tokens_src.py ---------- */"]
for a in ("accueil", "programme", "videotheque", "cinema", "moi"):
    gen.append(f".ile-app--{a} {{ --band: var(--app-{a}); --on-band: var(--on-app-{a}); }}")
for r in ("common", "uncommon", "rare", "epic", "legendary", "mythic"):
    gen.append(f".ile-dot--{r} {{ background: var(--rarity-{r}); }}")
gen.append(".ile-dot--iconic { background: linear-gradient(135deg, var(--rarity-iconic) 0%, var(--rarity-iconic) 34%, var(--rarity-iconic-glint) 50%, var(--rarity-iconic) 64%, var(--rarity-iconic-glint) 100%); box-shadow: inset 0 0 0 1.5px var(--rarity-iconic-edge); }")
for code, *_ in T.GENRES:
    c = code.lower()
    gen.append(f".ile-genre--{c} {{ background: var(--genre-{c}); color: var(--genre-{c}-ink); }}")
base = (HERE / "bundle.base.css").read_text()
fonts = "@import url(\"https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Nunito:wght@600;700;800;900&display=swap\");\n"
(OUT / "components").mkdir(exist_ok=True)
(OUT / "components" / "bundle.css").write_text(fonts + "/* Île — composants. Charger après tokens.css. */\n" + base + "\n".join(gen) + "\n")
print("contrast wood-lip-light on wood-deep:", round(ratio("wood-lip-light", "wood-deep"), 2), "· ink-strong on wood? n/a")
