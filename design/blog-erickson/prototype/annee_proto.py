"""L'année du prototype : mêmes gagnants que journal.json, mais les îles sont rangées dans l'ordre du voyage, en spirale autour de la première.
Les trajets sont calculés une fois, en unités de carte (1 = la largeur de l'île de la semaine). Écrit voyage.json."""
import json, math, os, random, sys
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(ICI))
import routes
A = json.load(open(os.path.join(os.path.dirname(ICI), 'journal.json'))); et = A['etapes']
r = random.Random(4)
DX, DY = 1.24, 1.04
iles = [(0.0, 0.0), (.72, 1.12)]
while len(iles) < len(A['joueurs']):
    a = iles[-1]; mieux = None; ta = math.atan2(a[1] / 1.48, a[0] / .65)
    for _ in range(4000):
        g, d = r.uniform(0, 2 * math.pi), r.uniform(1, 1.7); c = (a[0] + math.cos(g) * d * DX, a[1] + math.sin(g) * d * DY)
        if any(math.hypot((c[0] - x) / DX, (c[1] - y) / DY) < 1 for x, y in iles): continue
        t = (math.atan2(c[1] / 1.48, c[0] / .65) - ta) % (2 * math.pi)
        note = math.hypot(c[0] / .65, c[1] / 1.48) + .35 * d + (1.6 if t > math.pi else 0) + r.random() * .1
        if mieux is None or note < mieux[0]: mieux = (note, c)
    iles.append(mieux[1])
K, M = 60, 90
x0, y0 = min(x for x, _ in iles), min(y for _, y in iles); L, H = (max(x for x, _ in iles) - x0) * K + 2 * M, (max(y for _, y in iles) - y0) * K + 2 * M
px = lambda p: ((p[0] - x0) * K + M, (p[1] - y0) * K + M)
chemins, dernieres = [None], []
for k in range(1, len(et)):
    a, b = et[k - 1]['ile'], et[k]['ile']
    if a == b: chemins.append(None); continue
    connues = {e['ile'] for e in et[:k + 3]}  # la route reste visible deux semaines : elle évite aussi les îles à venir
    mer = routes.Mer([(px(iles[i])[0], px(iles[i])[1] - .06 * K, .46 * K, .42 * K, i) for i in sorted(connues)], L, H, (6, 6), 4)
    deja = {}
    for c in dernieres[-2:]: mer.marque(c, deja, 2.5)
    c = mer.chemin(a, b, deja, False); dernieres.append(c)
    q = c[::3] + ([c[-1]] if (len(c) - 1) % 3 else [])
    chemins.append([[round((x - M) / K + x0, 3), round((y - M) / K + y0, 3)] for x, y in q])
s = random.Random(9)
sem = [{'q': A['joueurs'].index(e['qui']), 'd': e['date'], 'p': round(3000 + 90 * k + s.randint(0, 2600)) , 'r': chemins[k]} for k, e in enumerate(et)]
json.dump({'joueurs': A['joueurs'], 'iles': [[round(v, 3) for v in p] for p in iles], 'semaines': sem}, open(os.path.join(ICI, 'voyage.json'), 'w'), separators=(',', ':'))
print(len(iles), 'îles', round(L / K, 1), 'x', round(H / K, 1), 'saut moyen', round(sum(math.dist(iles[et[k - 1]['ile']], iles[et[k]['ile']]) for k in range(1, 52)) / 51, 2))
import itertools
print('  '.join(f'{i}:{x:.1f},{y:.1f}' for i, (x, y) in enumerate(iles)))
