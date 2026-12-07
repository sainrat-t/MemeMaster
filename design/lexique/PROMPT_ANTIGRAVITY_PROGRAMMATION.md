# Prompt Antigravity : « Mon Top 5 » devient « Ma programmation »

> Décision de Thibaut, 07/12/2026. Fait foi : manifeste §1.1 et §8, SPEC_V1 §3.4, wireframes `design/app-boxoffice/v3.html`.
> Remplace `PROMPT_ANTIGRAVITY_TEXTES_EFFET.md` (même jour) : « sur tes 5 films » y devient « sur toute ta programmation ».

**Pourquoi :** « Top 5 » se lit comme les 5 premiers du box-office, à côté du vrai Top 20. Le joueur gère un cinéma : il **programme** ses 5 salles.

## Correspondances (textes visibles uniquement)

| Avant | Après |
|---|---|
| Mon Top 5 / ton Top 5 / le Top 5 | **Ma programmation** / ta programmation / la programmation |
| Mon Top 5 en salle | **Programmation en cours** |
| Mon prochain Top 5 | **Prochaine programmation** |
| Onglet TOP 5 | **PROGRAMME** |
| Sélecteur EN SALLE / PROCHAIN | **EN COURS / PROCHAINE** |
| aligner un film (dans le Top 5) | **programmer** un film |
| Verrouiller le(s) Top 5 | Verrouiller la (les) programmation(s) |
| Top 5 reconduit | programmation reconduite |
| sur tout ton Top 5 / à l'affiche (effets) | **sur toute ta programmation** |
| reste du Top 5 / autre film de ton Top 5 / de ton affiche | **tes 4 autres films** |
| Top 20 / Top {n} (conditions de stickers) | **Top 20 du box-office** / Top {n} du box-office |

Attention au **féminin** : « verrouillée », « reconduite », « déjà verrouillée », « Aucune programmation verrouillée ».

## Où

- **Effets** : `backend/app/services/case_service.py` (`format_case_rule_line`, `format_sticker_rule_line` : boîtiers, `ticket_stub`, `plaisir_coupable`, `outsider`, `passeport`, `immunite_cut`, `llama`, `copie_zero`, `carte_blanche`), `app/src/poc/catalog.js` (règles de repli, dont « synergie » → « combo »), `app/src/poc/cinemaMeta.js` (`getCaseRevealRuleText`).
- **Messages serveur** : `inventory_service.py`, `trade_service.py` (« verrouillée dans la programmation en cours »), `lineup_service.py` (déjà verrouillée, doublon, ARCHIVED, notif d'échange annulé), `cinema_tape_report_service.py` (push : « Ta programmation (S…) : … »).
- **Écrans** : `PlaytestTop5Page.tsx`, `PlaytestTapeReportPage.tsx`, `AdminSprint2Tabs.tsx` (libellés admin aussi, pour rester cohérent), barre d'onglets du shell.
- **Reveal** (`OpenBoosterPage.tsx` l. 1414) : supprimer le repli `'+0 multi (boîtier Standard)'` ; un boîtier Standard n'a pas de ligne dans Impact.

**Ne pas renommer** les identifiants, routes, tables ni clés d'API (`lineup`, `top5`, `/lab/top5`, `small_film_top5_pct`…). Les commentaires peuvent rester.

## Vérifier

- `grep -rn "Top 5\|TOP 5" app/src backend/app` ne renvoie plus que des commentaires ou des identifiants.
- Mettre à jour les tests qui comparent ces chaînes.
- Au reveal, Talon de ticket sur boîtier Standard affiche seulement : « Talon de ticket (Acquis) : +0,1 multi sur toute ta programmation. »
