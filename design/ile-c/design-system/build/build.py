"""Writes project/tokens.json and project/tokens.css from tokens_src.py, then checks contrast.
Usage: python3 -I design/ile-c/design-system/build/build.py"""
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


PAIRS = [(t, g) for t in ("ink", "ink-muted") for g in ("page", "surface")]
PAIRS += [("ink", "surface-sunk"), ("ink-day", "chip-day"), ("ink", "gold"), ("on-dark", "cocoa"), ("on-dark", "lagoon"),
          ("on-dark", "notif-badge"), ("on-dark", "num"), ("ink", "app-programme"), ("ink", "app-videotheque"),
          *((f"rarity-{r}-ink", f"rarity-{r}-bg") for r in T.RARITIES)]
# graphismes (3:1) : dessin cacao sur chaque fond d'icône, crème sur Paramètres, points sur page
GFX = [("cocoa", f"app-{a}") for a in ("programme", "videotheque", "cineclub", "tapereport", "boutique", "boxoffice", "loge", "courrier", "floydbook")]
GFX += [("icon-cream", "app-parametres"), ("notif", "page"), ("lagoon", "page"), ("cocoa", "page"), ("ring-dark", "line")]
bad = 0
for t, g in PAIRS:
    r = ratio(t, g)
    flag = "" if r >= 4.5 else "  < 4.5"
    bad += bool(flag)
    print(f"{t:22s} on {g:18s} {r:5.2f}{flag}")
for t, g in GFX:
    r = ratio(t, g); flag = "" if r >= 3 else "  < 3"
    bad += bool(flag); print(f"{t:22s} on {g:18s} {r:5.2f}{flag}  (graphisme)")
print("tokens:", len(T.COLORS), "colors ·", "failing pairs:", bad)

# ---- components/bundle.css = polices + règles de base + modificateurs générés
gen = ["", "/* ---------- Générés depuis tokens_src.py ---------- */"]
for a in ("programme", "videotheque", "cineclub", "tapereport", "boutique", "boxoffice", "loge", "parametres", "courrier", "floydbook"):
    gen.append(f".ilec-app--{a} {{ --app: var(--app-{a}); }}")
for r in T.RARITIES:
    gen.append(f".ilec-pill--{r} {{ background: var(--rarity-{r}-bg); color: var(--rarity-{r}-ink); }}")
gen.append(""".ilec-pill--iconic {
  background: linear-gradient(130deg, var(--rarity-iconic-bg) 0%, var(--rarity-rare-bg) 42%, var(--rarity-iconic-bg) 64%, color-mix(in srgb, var(--app-videotheque) 28%, var(--rarity-iconic-bg)) 100%);
  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--rarity-iconic-ink) 32%, var(--rarity-iconic-bg));
}""")
base = (HERE / "bundle.base.css").read_text()
fonts = "@import url(\"https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Nunito:wght@600;700;800&display=swap\");\n"
(OUT / "components").mkdir(exist_ok=True)
(OUT / "components" / "bundle.css").write_text(fonts + "/* Île C — composants de navigation. Charger après tokens.css. */\n" + base + "\n".join(gen) + "\n")
