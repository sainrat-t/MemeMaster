# Courrier

Les messages de service sous forme de SMS : une liste de conversations par expéditeur, puis des bulles qui portent leur action.

**Dans l'app :** nouvelle appli ; remplace la page Notifications (`NotificationsPage.tsx`) et les bandeaux de cadeau (`GiftNoticeBanner`).

- Expéditeurs : Boby (conseils, système), Le Guichet (packs, cadeaux), Box Office (résultats du dimanche), joueurs du Ciné-Club (défis). Avatar : l'icône de l'appli concernée, le portrait pour Boby.
- `ilec-msg` : ligne de 80 px, avatar 52 px, nom, aperçu sur 2 lignes, heure, `ilec-dot--s` si non lu. `ilec-msg--unread` passe l'aperçu en `ink`.
- Conversation : `ilec-day` entre deux jours, `ilec-bubble` (coin bas gauche `radius-tail`), texte 16 px, heure dessous. Une bulle peut porter un `ilec-btn--s`.
- Pas de champ de réponse : c'est un fil d'infos.
- Les non-lus allument le point de l'icône Courrier dans le téléphone.

**Le consommateur fournit :** expéditeur, texte, heure, action éventuelle.

**À éviter :** un message sans information ni action ; « Bienvenue ! » seul.
