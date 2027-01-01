"""Les routes du ferry : d'un rivage à l'autre, en contournant les îles.
Recherche de chemin sur une grille, puis lissage. Les vieilles routes se regroupent, les récentes s'écartent."""
import heapq, math


class Mer:
    def __init__(self, rochers, l, h, bords=(6, 6), pas=3):
        # rochers : centre, demi-largeur, demi-hauteur et numéro de l'île (None pour un obstacle qui n'est pas une île)
        self.l, self.h, self.rochers, self.bords = l, h, rochers, bords
        self.pas = PAS = pas
        self.par = {r[4]: r for r in rochers if r[4] is not None}
        self.marge = min(r[2] for r in rochers) * .3
        self.nx, self.ny = int(l // PAS), int(h // PAS)
        self.pres = {}
        for i in range(self.nx):
            for j in range(self.ny):
                x, y = i * PAS, j * PAS
                self.pres[i, j] = sorted((self.ecart(r, x, y), r[4] if r[4] is not None else -1) for r in self.rochers if abs(r[0] - x) < r[2] * 2 and abs(r[1] - y) < r[3] * 2)[:3]

    @staticmethod
    def ecart(r, x, y):
        """Distance approchée au bord d'une île, négative dedans."""
        d = math.hypot((x - r[0]) / r[2], (y - r[1]) / r[3])
        return (d - 1) * (r[2] + r[3]) / 2

    def large(self, x, y):
        return min(self.ecart(r, x, y) for r in self.rochers)

    def chemin(self, a, b, deja, attire):
        """deja : cases des routes déjà tracées. attire : les suivre (vieilles routes) ou les éviter (récentes)."""
        PAS = self.pas
        but, dep = (tuple(round(v / PAS) for v in self.par[i][:2]) for i in (b, a))

        def prix(c):
            if not (2 <= c[0] <= self.nx - 2 and self.bords[0] <= c[1] * PAS <= self.h - self.bords[1]): return 60
            p = 1.0
            for e, i in self.pres[c]:
                if i in (a, b): continue
                if e < 0: p += 40
                elif e < self.marge: p += (1 - e / self.marge) * 2.4
            if attire: return p * (.72 if c in deja else 1)
            return p + deja.get(c, 0)
        # Jamais plus que le vrai coût restant : le chemin trouvé reste le meilleur
        reste = lambda c: math.hypot(but[0] - c[0], but[1] - c[1]) * (.72 if attire else 1)
        dist, prec, tas, vus, memo = {dep: 0}, {}, [(reste(dep), dep)], set(), {}
        while tas:
            d, c = heapq.heappop(tas)
            if c == but: break
            if c in vus: continue
            vus.add(c); d = dist[c]
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1), (2, 1), (2, -1), (-2, 1), (-2, -1), (1, 2), (1, -2), (-1, 2), (-1, -2)):
                v = (c[0] + dx, c[1] + dy)
                if not (0 <= v[0] < self.nx and 0 <= v[1] < self.ny): continue
                if v in vus: continue
                if v not in memo: memo[v] = prix(v)
                n = d + math.hypot(dx, dy) * memo[v]
                if n < dist.get(v, 1e9): dist[v] = n; prec[v] = c; heapq.heappush(tas, (n + reste(v), v))
        l = [but]
        while l[-1] != dep: l.append(prec[l[-1]])
        return self.lisse([(x * PAS, y * PAS) for x, y in reversed(l)], a, b)

    def lisse(self, p, a, b):
        p = [list(q) for q in p]
        for _ in range(60):
            q = [p[0]] + [[(p[i - 1][k] + 2 * p[i][k] + p[i + 1][k]) / 4 for k in (0, 1)] for i in range(1, len(p) - 1)] + [p[-1]]
            for c in q[1:-1]:
                for r in self.rochers:
                    if r[4] in (a, b): continue
                    d = math.hypot((c[0] - r[0]) / r[2], (c[1] - r[1]) / r[3])
                    if 0 < d < 1.1:
                        c[0] = r[0] + (c[0] - r[0]) * (1 + (1.1 / d - 1) * .5); c[1] = r[1] + (c[1] - r[1]) * (1 + (1.1 / d - 1) * .5)
            p = q
        # La route va d'un rivage à l'autre
        ra, rb = self.par[a], self.par[b]
        i = max((k for k, c in enumerate(p) if self.ecart(ra, *c) < -2), default=0)
        j = min((k for k, c in enumerate(p) if self.ecart(rb, *c) < -2 and k > i), default=len(p) - 1)
        return [tuple(c) for c in p[i:j + 1]]

    def marque(self, p, deja, poids):
        PAS = self.pas
        for x, y in p:
            i, j = round(x / PAS), round(y / PAS)
            for u in range(-3, 4):
                for v in range(-3, 4):
                    if u * u + v * v <= 9: deja[i + u, j + v] = max(deja.get((i + u, j + v), 0), poids * (1 - math.hypot(u, v) / 4))


def trace(p):
    """Le chemin en courbes douces."""
    if len(p) < 3: return 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in p)
    q = p[::2] + ([p[-1]] if len(p) % 2 == 0 else [])
    s = f'M{q[0][0]:.1f} {q[0][1]:.1f}'
    for u, v in zip(q[1:-1], q[2:-1] + [None]):
        m = q[-1] if v is None else ((u[0] + v[0]) / 2, (u[1] + v[1]) / 2)
        s += f'Q{u[0]:.1f} {u[1]:.1f} {m[0]:.1f} {m[1]:.1f}'
    return s
