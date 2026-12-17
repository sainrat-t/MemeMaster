# Brief Antigravity : 1 sticker garanti par pack

Tu es Antigravity : tout le code. Ce brief vient de la session game design (Claude Code). Décision de Thibaut du 07/12, après ses tirages de playtest : avec 10 % par cassette, **59 % des packs sortaient sans aucun sticker**, alors que les stickers portent le multi du Top 5.

Ce qui fait foi : manifeste §5.1 et §6.1, SPEC_V1 §2.5, `design/stickers/README.md` (section Taux).

## La règle

1. **Chaque pack pose 1 sticker garanti** sur une de ses 5 cassettes, choisie au hasard (uniforme).
2. Ce sticker est tiré **sur la table normale** : chaque sticker éligible (`permanent` et `seasonal` actif) pèse son `drop_rate`. Pas de nouvelle table, pas de plafond de rareté : Epic, Legendary et Mythic peuvent sortir.
3. **Les tirages indépendants actuels ne changent pas** : 10 % de densité par cassette, chaque sticker contre son `drop_rate`.
4. Ordre : d'abord le sticker garanti, puis les tirages indépendants, avec le plafond de 3 par boîtier et sans doublon sur un même boîtier. Les stickers conditionnels (God Pack…) gardent leur priorité actuelle sur le plafond.
5. Le garanti vaut pour **tous les packs** : gratuit, routine, acheté en Bobines, thématique, God Pack, et packs de l'onboarding s'ils passent par le moteur.
6. Rien ne distingue le sticker garanti des autres au reveal, dans la fiche ou en base : c'est un sticker comme un autre (pas de flag joueur). Un champ de log technique dans `BoosterOpenLog` est bienvenu pour vérifier les taux.

## Configuration

- Nouvelle clé dans `game_configs` : `guaranteed_stickers_per_pack`, valeur **1**. À 0, on retombe exactement sur le comportement d'avant.
- Les `drop_rate` du catalogue restent la seule source des poids.

## Où toucher

- `backend/app/services/sticker_service.py` : un tirage pondéré d'un sticker (sans doublon avec ceux déjà sur le boîtier).
- `backend/app/services/booster_service.py`, étape 7 du moteur, dans les deux chemins de tirage (preview et ouverture réelle) : choisir l'index de la cassette, poser le sticker garanti, puis lancer `roll_stickers_for_card`.

## Tests et simulation

Relance la simulation à 10 000 ouvertures et vérifie, à ±10 % près :

| Mesure | Attendu |
|---|---|
| Packs sans sticker | 0 % |
| Stickers par pack | 1,5 |
| Packs avec un Epic ou mieux | 10,2 % (avant : 3,5 %) |
| Packs avec un ×1,5 (`copie_zero` ou `carte_blanche`) | 1,05 % (avant : 0,35 %) |
| Packs avec `carte_blanche` | 0,15 % (avant : 0,05 %) |
| Cassettes à 2 stickers ou plus | 0,11 par pack |

Ajoute un test : avec `guaranteed_stickers_per_pack = 0`, les distributions sont identiques à celles d'avant le changement.

Si le Reveal Impact ou l'économie (recyclage, §10.5) montrent un effet de bord, signale-le à Thibaut avant de livrer.
