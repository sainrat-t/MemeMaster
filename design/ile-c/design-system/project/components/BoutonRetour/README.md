# BoutonRetour

Rond crème de 44 px avec une flèche : il remonte d'un niveau à l'intérieur d'une appli, par exemple d'une conversation à la liste du Courrier.

**Dans l'app :** pages de détail ouvertes depuis une appli (conversation, fiche cassette, choix d'un film).

- Placé juste à droite de la croix (`space-2`), dans `ilec-apphead__nav`.
- N'apparaît jamais au premier niveau d'une appli : là, la croix et le bouton téléphone suffisent.
- Le geste retour du système (bord gauche sur iPhone, bouton retour sur Android) fait la même chose.

**Le consommateur fournit :** le lien vers le niveau du dessus, `aria-label` qui le nomme (« Revenir au Courrier »).

**À éviter :** une flèche qui ramène au téléphone ou à La Place.
