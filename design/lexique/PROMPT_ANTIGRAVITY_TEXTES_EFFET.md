# Prompt Antigravity : textes d'effet sans « Top 5 »

> ⚠️ **Remplacé le 07/12 par [`PROMPT_ANTIGRAVITY_PROGRAMMATION.md`](./PROMPT_ANTIGRAVITY_PROGRAMMATION.md)** : « sur tes 5 films » devient « sur toute ta programmation ».

> Décision de Thibaut, 07/12/2026. Fait foi : manifeste §1.1 (« Textes d'effet »), §7, SPEC_V1 §3.3.

## Le problème

Au reveal, le panneau **Impact** affiche « +0,1 multi sur tout ton Top 5. » juste à côté de conditions qui parlent du « Top 20 ». Le joueur lit « Top 5 » comme les 5 premiers du box-office, pas comme ses 5 films.

## La règle

- Dans un **texte d'effet** (reveal, fiche cassette, Tape Report), on n'écrit **jamais « Top 5 »**.
- Effet sur les 5 films : **« sur tes 5 films »**.
- Effet qui regarde les 4 autres : **« tes 4 autres films »**.
- Classement réel : **« Top 20 du box-office »** (ou « Top N du box-office » quand le seuil est paramétré).
- « Mon Top 5 » reste le nom de l'onglet, des écrans et des messages d'erreur de verrouillage : **ne pas y toucher**.

## À changer

### Backend — `backend/app/services/case_service.py`

| Fonction / code | Aujourd'hui | Devient |
|---|---|---|
| `format_case_rule_line` (×) | `×{n} multi sur tout ton Top 5` | `×{n} multi sur tes 5 films` |
| `format_case_rule_line` (+) | `+{n} multi sur tout ton Top 5` | `+{n} multi sur tes 5 films` |
| `ticket_stub` | `+{n} multi sur tout ton Top 5.` | `+{n} multi sur tes 5 films.` |
| `plaisir_coupable` | `… entre dans le Top {top_n}.` | `… entre dans le Top {top_n} du box-office.` |
| `outsider` | `… entre dans le Top {top_n}.` | `… entre dans le Top {top_n} du box-office.` |
| `passeport` | `… pays absent du reste de ton Top 5 (Tour du Monde).` | `… pays absent de tes 4 autres films (Tour du Monde).` |
| `immunite_cut` | `+{n} multi sur tout ton Top 5, et au moins +{floor} jetons même hors du Top 20.` | `+{n} multi sur tes 5 films, et au moins +{floor} jetons même hors du Top 20 du box-office.` |
| `llama` | `… d'un autre film de ton Top 5.` | `… d'un de tes 4 autres films.` |
| `copie_zero` | `×{n} multi sur tout ton Top 5.` | `×{n} multi sur tes 5 films.` |
| `carte_blanche` | `… et ×{n} multi sur tout ton Top 5.` | `… et ×{n} multi sur tes 5 films.` |

### Front — `app/src/poc/cinemaMeta.js`

- `getCaseRevealRuleText` (l. 439) : `` `${info.multiText} sur tout ton Top 5` `` → `` `${info.multiText} sur tes 5 films` ``.

### Front — `app/src/poc/catalog.js` (repli quand le serveur n'envoie pas `rule_text`)

Ces textes utilisent encore « l'affiche » au sens de l'ancien deck (lexique du 03/12 : « affiche » = l'affiche du film, seulement).

| Ligne | Aujourd'hui | Devient |
|---|---|---|
| 200 | `+0,1 multi à l'affiche.` | `+0,1 multi sur tes 5 films.` |
| 349 | `… et entre dans le Top 20.` | `… et entre dans le Top 20 du box-office.` |
| 362 | `… entre dans le Top 20.` | `… entre dans le Top 20 du box-office.` |
| 376 | `… pays absent du reste de l'affiche.` | `… pays absent de tes 4 autres films.` |
| 391 | `+0,3 multi à l'affiche. Hors du Top 20, …` | `+0,3 multi sur tes 5 films. Hors du Top 20 du box-office, …` |
| 433 | `… d'un autre film de ton affiche.` | `… d'un de tes 4 autres films.` |
| 463 | `×1,5 multi à l'affiche.` | `×1,5 multi sur tes 5 films.` |
| 478 | `… pour chaque synergie, et ×1,5 multi à l'affiche.` | `… pour chaque combo, et ×1,5 multi sur tes 5 films.` |

### Front — `app/src/pages/OpenBoosterPage.tsx` (l. 1414)

- Le repli `'+0 multi (boîtier Standard)'` affiche une ligne qui ne dit rien (« Boîtier Standard · +0 multi (boîtier Standard) »). **Un boîtier Standard n'a pas de ligne dans Impact** : supprimer le repli et n'afficher la ligne boîtier que si `caseRule` existe.

## Vérifier

- Tests backend qui comparent ces chaînes : les mettre à jour.
- `grep -rn "Top 5\|à l'affiche" backend/app/services/case_service.py app/src/poc/catalog.js app/src/poc/cinemaMeta.js` ne doit plus rien renvoyer dans un texte d'effet.
- Au reveal : une cassette avec Talon de ticket et un boîtier Standard affiche seulement « Talon de ticket (Acquis) : +0,1 multi sur tes 5 films. »
