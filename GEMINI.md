# Organisation du projet et responsabilités des agents

Jusqu'à nouvel ordre (répartition du 24/11/2026), les responsabilités sur le projet **MemeMaster** sont réparties ainsi :

- **Game-Design et UX-UI de l'app** : Claude Code. Il tient [`docs/MANIFESTE_GAME_DESIGN.md`](docs/MANIFESTE_GAME_DESIGN.md) et les maquettes, et rédige les briefs d'intégration (ex. [`design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md`](design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md)). Il n'écrit pas le code.
- **3D designer, Case Opening, Curation, Console d'admin, Lead Tech (architecture, infra, technique transverse, etc.) et tout le code** (backend, scène 3D, front de l'app joueur) : Google Antigravity.

## Garde-fous pour Google Antigravity

1. **Rester dans son périmètre** : limiter toute action directe (conception, édition de code ou de documentation, refactoring) au périmètre attribué à Google Antigravity : 3D, Case Opening, Curation, Console d'admin, Lead Tech, sujets techniques transverses, et le code qui intègre les décisions de game design et d'UX-UI.
2. **Intégrer sans réinventer** : le manifeste, les maquettes et les briefs de Claude Code font foi pour les règles, les chiffres, les écrans et le texte affiché. Un chiffre manquant, une règle floue ou un écran absent devient une question à l'utilisateur, pas une décision prise dans le code.
3. **Confirmation préalable hors périmètre** : si une demande, une modification ou une décision change le **Game-Design** (ex. règles de jeu, économie, équilibrage, `docs/MANIFESTE_GAME_DESIGN.md`) ou l'**UX-UI de l'app** (ex. écrans, parcours utilisateur, design system ou composants UI de l'application), **s'arrêter et demander une confirmation explicite à l'utilisateur avant d'agir**.
4. **Exception actée le 24/11/2026** : Google Antigravity conçoit et construit lui-même les écrans « Pick your pack » et « Shelve it » du tuto v2, dans le cadre fixé par [`design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md`](design/onboarding/PROMPT_ANTIGRAVITY_TUTO_V2.md).
5. **Design system** : pour tout écran ou composant de l'app joueur, suivre le design system « Île C » décrit dans [`AGENTS.md`](AGENTS.md).
