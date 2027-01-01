"""L'année d'exemple du journal de voyage : 52 semaines inventées, 35 gagnants à la semaine 50. Écrit journal.json.
Une île n'existe qu'à la première victoire de son joueur, près de l'escale précédente, et ne bouge plus. Unité : la largeur d'une île."""
import datetime, json, math, os, random

r = random.Random(7)
HABITUES = {'j': 'jeanpipou', 'l': 'lea_cinema', 's': 'static_sam', 'n': 'nina_35mm', 'm': 'marcel_vhs', 't': 'thibaut_test', 'o': 'oscar_du_port'}
NOUVEAUX = iter(['popcorn_total', 'la_cabine', 'zoe_zoom', 'max_travelling', 'ticket_dore', 'rideau_rouge', 'dolly_shot', 'hugo_hors_champ', 'lola_raccord', 'plan_fixe', 'milo_generique', 'super_huit', 'lowres_hero', 'bobine_folle',
                 'ines_ouvreuse', 'grand_angle', 'karim_clap', 'velours_bleu', 'emma_fondu', 'strapontin', 'gus_grain', 'noe_neon', 'mamie_matinee', 'double_seance', 'lili_lumiere', 'cadreur_fou', 'rang_d', 'tom_technicolor'])
# Une lettre : un habitué. Un point : un nouveau gagnant.
SUITE = 'l.' + 'sl..n.t.ssm..l.j.n' + '..m.j..o..tl..n..j..mo..j..l.n' + 'jl'
gagnants = [HABITUES[c] if c in HABITUES else next(NOUVEAUX) for c in SUITE]

DX, DY = 1.5, 1.14  # écart mini entre deux îles : la place d'une photo à côté
iles, rang = [], {}


def cadre(p):
    x, y = [a for a, _ in p], [b for _, b in p]
    return max((max(x) - min(x) + 1.5) / 374, (max(y) - min(y) + 1.3) / 600)


for k, q in enumerate(gagnants):
    if q in rang: continue
    if not iles: iles.append((0.0, 0.0)); rang[q] = 0; continue
    if len(iles) == 1: iles.append((.86, 1.42)); rang[q] = 1; continue  # en diagonale : les deux premières remplissent l'écran
    a = iles[rang[gagnants[k - 1]]]; mieux = None
    for _ in range(3000):
        g, d = r.uniform(0, 2 * math.pi), r.uniform(1.1, 6)
        c = (a[0] + math.cos(g) * d, a[1] + math.sin(g) * d)
        if any(math.hypot((c[0] - x) / DX, (c[1] - y) / DY) < 1 for x, y in iles): continue
        note = cadre(iles + [c]) * 374 + .16 * d + r.random() * .12
        if mieux is None or note < mieux[0]: mieux = (note, c)
    rang[q] = len(iles); iles.append(mieux[1])

J = datetime.date(2026, 1, 7)
etapes = [{'qui': q, 'ile': rang[q], 'date': (J + datetime.timedelta(7 * i)).isoformat()} for i, q in enumerate(gagnants)]
json.dump({'iles': [[round(v, 3) for v in p] for p in iles], 'etapes': etapes, 'joueurs': list(rang)}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'journal.json'), 'w'), indent=0)
for n in (2, 20, 50): print(n, 'semaines,', len({e['ile'] for e in etapes[:n]}), 'îles,', round(1 / cadre([iles[i] for i in {e['ile'] for e in etapes[:n]}])), 'px par île,', etapes[n - 1])
print(len(etapes))
