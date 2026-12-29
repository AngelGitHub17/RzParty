# Journal des mises à jour

Chaque version commence par « ## numéro — date ». La page de présentation et les serveurs
locaux lisent ce fichier : pense à augmenter la version dans package.json à chaque publication.

## 0.25.0 — 29 décembre 2026
- Nouveau : 16 succès à réussir avec ton profil, avec une barre d'avancement pour chacun (« Modifier mon profil »).
- 8 pièces de personnage à débloquer grâce aux succès :
  - chapeaux : casquette à hélice, toque de chef, chapeau de sorcier, couronne de fleurs, champignon et auréole ;
  - accessoires : médaille et ailes.
- Une annonce s'affiche à la fin de la partie quand tu réussis un succès. Dans l'éditeur, touche une pièce verrouillée pour savoir comment l'obtenir.
- Les mêmes succès arrivent dans RzParty 3DS 0.6.0.
- Alunissage et Course d'escargots : les bots « difficile » jouent enfin mieux que les bots « facile ».
- Sécurité : un message trafiqué ne permet plus de jouer avec le profil de quelqu'un d'autre.

## 0.24.0 — 23 décembre 2026
- Nouveau : la « Soirée RzParty », de 3 à 6 modes à la suite avec un classement général.
  - Programme varié composé tout seul, à mélanger ou à changer étape par étape.
  - « Parties courtes » joue chaque mode dans sa version la plus courte ; « Mes réglages » garde ceux du salon.
  - 10, 7, 5, 4… points selon la place à chaque étape, doublés à la finale, et un podium de la soirée en 3D.
  - Les réglages du salon reviennent comme avant à la fin.
- En Survie avec des vies, les éliminés sont classés selon leur durée de survie au podium.
- Si le chef part pendant le podium, le nouveau chef a tout de suite les boutons pour continuer.

## 0.23.0 — 23 décembre 2026
- Nouveau mode « Gribouillis » : à tour de rôle, dessine un mot secret pendant que les autres le devinent.
  - 11 couleurs, 3 épaisseurs, gomme, annuler, tout effacer ; au doigt, au stylet ou à la souris.
  - Des lettres se dévoilent peu à peu, et le jeu prévient quand on est à une lettre près.
  - Les bots dessinent aussi (39 croquis), et le dessin fini est accroché au chevalet en 3D.
- Nouveau mode « Baratin » : complète une phrase vraie mais incroyable avec un mensonge, puis trouve la vérité parmi les réponses.
  - 45 phrases, points pour la vérité trouvée et pour chaque joueur piégé (et le nez qui s'allonge).
- 4 nouveaux mini-jeux (39 en tout) :
  - Gobelets mélangés : suis la balle des yeux.
  - Partage du trésor : choisis un coffre en secret, mais il se partage entre ceux qui l'ont pris.
  - Coupe juste : coupe la baguette à la bonne proportion, à l'œil.
  - Drôle de mouton : trouve le seul mouton différent du troupeau.
- « L'intrus » peut maintenant tomber sur Gobelets mélangés et Drôle de mouton.
- Les gros mots sont refusés dans les propositions de ces deux modes.

## 0.22.0 — 22 décembre 2026
- Nouveau mode « La Grande Kermesse » : fais le tour de la fête foraine, achète des stands et fais payer les visiteurs.
  - 6 allées de 3 stands, 2 petits trains, surprises, duels, fontaine aux vœux et Labyrinthe des miroirs, sur un plateau en 3D (et un plan à plat sur téléphone).
  - Enchères secrètes quand un joueur refuse un stand, rachat du stand d'un autre, agrandissements jusqu'à l'attraction vedette.
  - Partie de 8, 12 ou 16 tours, sans élimination : un joueur ruiné repart avec un coup de pouce.
- Salon plus simple :
  - Galerie des modes en images, par famille, avec la durée et ce qu'il faut pour jouer, et un bouton « Choisis pour nous ».
  - « Comment on joue ? » : les règles de chaque mode en trois étapes, dans le salon et pendant la partie (bouton « ? »).
  - « Inviter » : QR code et lien à copier ou à partager, même avec chacun son écran.
  - « Compléter à 4 » ajoute les bots d'un coup, et « Lancer la partie » reste toujours visible en bas de l'écran.
  - Créer une partie est maintenant le grand bouton de la page de jeu.
- Pendant la partie :
  - Un son, une vibration et un bandeau préviennent quand c'est à toi de jouer.
  - Nouveaux sons : compte à rebours, dés, tickets, victoire.
  - Réactions rapides (👏 😂 😱…) visibles par tous.
  - L'écran ne se met plus en veille pendant une partie, si le navigateur le permet.
  - Au podium : « Revanche ! » relance la même partie, et les scores finaux sont affichés.
- Confort (bouton ⚙️), réglable sur chaque appareil : sons et volume, vibrations, texte plus grand, moins d'animations, plein écran.
- Corrige le message « Tu es éliminé » affiché à ceux qui regardaient simplement un duel.
- Bombe à mots : au téléphone, le bouton « Envoyer » ne sort plus de l'écran.
- Cris en folie, Cache-cache, Défis et Parcours solo disent ce qui manque avant de lancer, au lieu de démarrer pour rien.

## 0.21.1 — 7 décembre 2026
- Mises à jour (rzparty-maj, bouton de la page /hote, mettre-a-jour.bat et .sh) : elles ne sont plus bloquées par un fichier modifié sur place (par exemple start.bat, dont seules les fins de ligne différaient). Les modifications locales sont mises de côté avec « git stash », puis le jeu passe directement à la nouvelle version. La mise à jour n'est refusée que si le dossier contient des commits absents de GitHub.

## 0.21.0 — 7 décembre 2026
- Personnages : bien plus de choix.
  - Couleurs sur mesure : en plus de la palette, un spectre complet (teinte et luminosité, curseur de saturation, couleur exacte), pour le corps comme pour l'accent.
  - Yeux « Avec cils » et « Étoiles », bouches « Dents de lapin » et « Bisou ».
  - Chapeaux « Haut-de-forme », « Oreilles de chat » et « Petites cornes », accessoire « Cape ».
  - Motifs du corps : ventre clair, taches ou rayures (dans la couleur d'accent).
- Tour du monde :
  - La carte boucle comme un vrai globe : depuis le Japon, on traverse le Pacifique Nord vers le Canada, et un chemin du Pacifique Sud relie l'Australie au Mexique. Le tour passe par l'Afrique, l'Asie, l'Océanie, les Amériques, puis revient en Europe par l'Atlantique.
  - Photo-souvenir : il faut maintenant s'arrêter sur la destination pour l'avoir (passer devant ne suffit plus).
  - Le globe se fait tourner au doigt ou à la souris, avec zoom (molette ou pincement) ; double-clic pour recentrer. Il revient seul sur le joueur au tour suivant.
- Île aux défis : les éruptions se cumulent vraiment. Une case Éruption pendant une éruption ajoute −4 (−8, −12…) au lieu de faire reculer.
- 3D : corrige des scènes qui se figeaient. Chaque vue 3D laissait un contexte graphique ouvert, et le navigateur coupait les plus anciens au bout d'un moment. Les scènes inutilisées sont aussi libérées, et une erreur d'animation ne fige plus l'affichage.
- Page de présentation : nouvelle image du Tour du monde.

## 0.20.0 — 11 novembre 2026
- Trois nouveaux mini-jeux en 3D :
  - Chamboule-tout : le viseur va et vient devant la pyramide de 6 boîtes, de plus en plus vite ; lance au bon moment pour tout faire tomber (+4 points si les 6 tombent). Stand de fête foraine, boîtes qui dégringolent.
  - Ombres chinoises : une ombre se dessine sur le drap éclairé par la lampe (penchée, parfois retournée) ; trouve à quoi elle appartient parmi 4 images. Le plus rapide marque 3 points. 7 ombres.
  - Cornet glacé : mémorise la commande (les boules de bas en haut), puis refais le cornet de mémoire ; une boule de plus à chaque commande. Le bon cornet le plus rapide marque 3 points.
- L'intrus : Ombres chinoises (la bonne image) et Cornet glacé (la commande) ont aussi leurs coups de pouce secrets.

## 0.19.1 — 11 novembre 2026
- Île aux défis : les dés montrent leur résultat face à la caméra (et non plus vers le ciel), et restent tournés vers elle quand le joueur se déplace.

## 0.19.0 — 11 novembre 2026
- Défis (nouveau mode, en équipe) : tous les humains ensemble contre les bots du salon. À chaque mini-jeu, le défi est réussi si votre meilleur joueur finit devant le meilleur bot : 100 points + 50 par joueur devant les bots, multipliés par la série (×1, ×1,5, ×2… jusqu'à ×4). Un défi raté coûte un cœur (3 ou 5) et remet la série à zéro ; les bots montent de niveau tous les 3 défis réussis. Tableau des 5 meilleurs scores gardé sur le serveur (data/defis.json), « Nouveau record ! » quand on le bat. En 3D : les deux estrades face à face, les cœurs de l'équipe et le tableau d'affichage.
- L'intrus : 5 mini-jeux de plus avec coups de pouce secrets (11 en tout) : Mémo-flash (la suite à refaire), Aiguillages (le bon réglage), Escalier secret (les choix des autres en direct), Puzzle express (la bonne moitié), Couleurs piégées (la couleur de l'encre).
- Deux nouveaux mini-jeux en 3D :
  - Feu d'artifice : la fusée monte en ralentissant, marque une pause au sommet puis retombe ; fais-la éclater pile en haut (100 points), l'éclat est d'autant plus grand. 3 fusées.
  - Course d'escargots : tapote pour faire avancer ton escargot jusqu'à la salade, mais pas plus de 8 appuis par seconde, sinon il s'essouffle (💦) ! Une jauge montre ton rythme. Équitable au téléphone comme au clavier.
- Test du plateau personnalisé : tient compte des égalités au mini-jeu.

## 0.18.0 — 11 novembre 2026
- Bataille (nouveau mode) : deux équipes, Soleil et Lune, tirent sur une corde. Après chaque mini-jeu, l'équipe la mieux classée (moyenne des places, équitable même à 1 contre 2) tire le foulard d'un cran ; la première à l'amener dans son camp gagne (corde de 3, 5 ou 7 crans). En 3D : la corde au-dessus d'une flaque de boue, les équipes qui se penchent pour tirer, la boue qui éclabousse.
- Parcours solo (nouveau mode) : un chemin de 6 ou 10 étapes qui monte vers une coupe, un mini-jeu par étape contre les bots du salon, de plus en plus forts (facile, moyen, puis difficile). Au début, finir dans la première moitié suffit ; à la fin, il faut gagner. Une étape ratée coûte une vie (3 ou 5). Jouable à plusieurs : chacun sa progression.
- Pastilles des joueurs : équipe (☀️/🌙) en Bataille, étape et vies dans le Parcours solo.
- Page de présentation : images de Bataille et du Parcours solo.

## 0.17.0 — 11 novembre 2026
- Deux nouveaux modes inspirés du menu « Mini-jeux » :
  - L'intrus : à chaque manche, un joueur est désigné en secret et reçoit des coups de pouce (« Psst… ») pendant le mini-jeu : la bonne réponse, la bonne case, la chaîne qui arrive… Après le mini-jeu, chacun vote pour le tricheur (+2 par bon soupçon, +3 à l'intrus s'il passe inaperçu). Mini-jeux concernés : Va-et-vient, Coup d'œil, Où est-il ?, Zappeur fou, Paires de fruits, Calcul express. Scène 3D : les suspects alignés devant les toises, projecteur sur l'intrus à la révélation.
  - Jeu libre : le chef choisit chaque mini-jeu dans la liste (avec leurs images), ou au hasard ; 3, 2, 1 points selon la place.
- Cris en folie, Cache-cache et Tic-tac-boum en 3D : un salon (canapé, buffet, télé, plante), les téléphones sur la table basse qui vibrent quand ils crient, les cachettes qui sonnent 🔔 et le ✔ des téléphones trouvés, la bombe à fils de couleur qui saute de joueur en joueur avec la consigne au-dessus.
- Va-et-vient corrigé : avec « animations réduites » activé sur l'ordinateur ou le téléphone, les passants restaient figés au bord de l'écran (impossible de compter). Les animations des mini-jeux et des jeux de salon ne sont plus coupées par ce réglage. Va-et-vient passe aussi en 3D (une maisonnette dont la porte s'ouvre, des passants qui entrent et sortent) et le pavé de réponse tient sur l'écran du téléphone.
- Page de présentation : images des nouveaux modes, des jeux de salon en 3D et de Va-et-vient.

## 0.16.0 — 11 novembre 2026
- Trois nouveaux jeux de salon, qui se jouent avec les téléphones posés ou cachés dans la pièce :
  - Tic-tac-boum : la bombe passe de main en main ; pour la passer, réussis la consigne (coupe le bon fil, touche le bon symbole, appuie le bon nombre de fois, maintiens le bouton, numéros dans l'ordre). Une erreur raccourcit la mèche. Tic-tac de plus en plus rapide, BOUM !
  - Cris en folie : chaque téléphone posé sur la table pousse le cri d'une bête ; attrape celui de la bête affichée et touche ton visage dessus. Premier à 3, 5 ou 7 points.
  - Cache-cache : un joueur cache tous les téléphones, ils sonnent toutes les 10 secondes, trouvez-les tous en 80 secondes ! Chacun cache à son tour (1 ou 2 tours).
- Les sons sont fabriqués par le navigateur (aucun fichier) ; un bandeau propose d'activer le son si le téléphone l'a coupé. Les téléphones restent allumés pendant ces jeux quand le navigateur le permet.
- Page de présentation : images des trois nouveaux modes.

## 0.15.0 — 11 novembre 2026
- Tous les mini-jeux ont maintenant leur 3D :
  - Alunissage en vraie 3D : la Lune et ses cratères, la Terre au loin, une capsule par joueur avec son moteur en flammes, poussière (ou fumée) à l'atterrissage.
  - Les mini-jeux qui se jouent « à plat » (Dégaine !, Calcul express, Mémo-flash, Piratage, Couleurs piégées, Coup d'œil, Tri éclair, Va-et-vient, Paires de fruits, Où est-il ?, Zappeur fou, Puzzle express, Aiguillages, Chrono à l'aveugle) gardent leur affichage lisible, avec en tête un décor 3D : chaque joueur sur une colonne qui monte avec son score, une couronne pour le premier, des sauts et des confettis à chaque point.
- Sur la manette (téléphone), le décor est masqué pour laisser toute la place au jeu ; il est plus petit sur les petits écrans.
- Page de présentation : nouvelles images de ces 15 mini-jeux.

## 0.14.0 — 11 novembre 2026
- Mini-jeux en 3D, deuxième lot :
  - Patate explosive : les joueurs en cercle sur une petite île, la bombe au-dessus du porteur, une flèche vers le suivant, le BOUM ; les éliminés restent assis.
  - Tour de cadeaux : de vrais paquets enrubannés qui s'empilent sur le socle de chacun, le cadeau qui se balance au bout de sa corde, la caméra qui monte avec la tour, et les tours ratées qui s'écroulent.
  - Ruée vers l'Ouest : la façade d'un saloon, volets qui s'ouvrent sur des bandits (à viser) ou des habitants (à épargner).
  - Chasse aux perles : six huîtres au fond de la mer, perles, perles dorées ou crabes qui pincent, algues et bulles.
  - Course de haies : piste de stade avec un couloir par joueur, haies qui tombent, caméra qui suit ma course (ou le premier sur l'écran commun).
  - Labyrinthe : un jardin de haies vu d'en haut, l'étoile de sortie qui tourne ; on glisse toujours du doigt dessus.
  - Escalier secret : un grand escalier par joueur, les personnages grimpent marche par marche, « +n » au moment de la révélation.
- Aiguillages reste en 2D pour l'instant : suivre les rails des yeux y est plus lisible à plat.
- Mêmes règles, mêmes commandes qu'avant (boutons, clavier, glisser) ; sans WebGL, l'affichage 2D reste.
- Page de présentation : nouvelles images de ces 7 mini-jeux.

## 0.13.1 — 11 novembre 2026
- Installeurs avec un dépôt GitHub privé : avec un jeton en lecture seule (`RZ_GITHUB_TOKEN` dans `/etc/rzparty/rzparty.env`), le serveur télécharge les installeurs une fois et les sert lui-même (`/telecharger/installeur/…`) ; les visiteurs n'ont plus besoin d'accéder à GitHub.
- Journal du serveur plus clair quand les installeurs sont introuvables (dépôt privé sans jeton).

## 0.13.0 — 11 novembre 2026
- Mini-jeux en 3D, premier lot de 8 :
  - Tape-taupe : pelouse, trous, taupes qui sortent (les dorées brillent) et maillet ; les trous se touchent au premier contact, comme avant.
  - Ballons volants : les ballons montent de la prairie en se balançant et éclatent en confettis de leur couleur.
  - Grand tremplin : tremplin en bois, piste enneigée avec repères de distance, sapins, et ton personnage sur ses skis.
  - Liane folle : branche, liane qui se balance, rivière et rives ; éclaboussures si l'on tombe à l'eau.
  - Ressort : un vrai ressort qui se comprime, la jauge d'élan à côté, et ton personnage qui s'envole.
  - Pas comptés : ton personnage marche, le décor défile, ses traces restent… puis le brouillard tombe.
  - Photo souvenir : le modèle dans un petit studio photo, du rictus au grand sourire, et le flash.
  - Tirs au but : vu de derrière le tireur, gardien qui plonge, ballon au fond (ou pas), public qui saute.
- Ces mini-jeux montrent ton propre personnage ; sur l'écran commun, celui du meilleur essai rejoué.
- Mêmes règles, mêmes trajectoires et mêmes commandes qu'avant (boutons, clavier) ; sans WebGL, l'affichage 2D reste.
- La boîte à outils 3D est désormais partagée entre les modes et les mini-jeux, et chargée seulement quand il le faut.
- Page de présentation : nouvelles images de ces 8 mini-jeux.

## 0.12.1 — 11 novembre 2026
- Page de présentation : les installeurs s'affichent même quand le serveur n'arrive pas à joindre GitHub (refus, limite de demandes, pare-feu) : la page les cherche alors elle-même depuis le navigateur.
- Si la version du serveur n'a pas encore d'installeurs, ceux de la dernière version publiée sont proposés (ils se mettent ensuite à jour tout seuls).
- Lien vers toutes les versions publiées sur GitHub quand aucun installeur n'est trouvé ; message dans le journal du serveur si GitHub ne répond pas ; jeton facultatif `RZ_GITHUB_TOKEN`.

## 0.12.0 — 10 novembre 2026
- Passage en 3D, deuxième étape : Bingo des copains (machine à boules qui tourne, boule tirée qui roule avec le personnage dedans, derniers tirés sur leurs socles, BINGO sous les confettis).
- Trios en 3D : table ronde des personnages du centre et estrade de chaque joueur ; on touche directement un personnage du centre puis celui à remplacer ; trios marqués sous les confettis.
- Paires cachées en 3D : 24 personnages sur une place pavée, à toucher pour les révéler ; les paires prennent la couleur du joueur, ceux qui bougent sautent.
- Test d'amitié en 3D : un tapis par réponse ; à la révélation, chacun rejoint le sien et les réponses communes s'illuminent de cœurs.
- Quiz entre amis en 3D : plateau télé, vedette sous le projecteur, pupitres, et chacun rejoint le panneau de son pari à la révélation.
- Bombe à mots en 3D : cercle autour du feu de camp, bombe qui passe de main en main et crépite de plus en plus vite, BOUM !
- Pseudos vérifiés : 2 à 16 caractères avec une lettre, pas d'insulte, de grossièreté, de lien, de numéro ni de nom réservé (hôte, admin…). Le problème s'affiche pendant la frappe, avec les règles ; un profil dont le pseudo ne respecte pas les règles doit être renommé avant de jouer (signalé aussi sur /hote).
- Page /hote ouverte par défaut à tout le réseau local du serveur (pratique sur un conteneur LXC sans écran), y compris les appareils en IPv6 donnés par la box ; jamais depuis Internet. RZ_ADMIN_FROM=local la réserve à la machine du serveur.
- Page de présentation : nouvelles images de ces six modes.

## 0.11.1 — 10 novembre 2026
- Île aux défis : à chaque défi (sauf la cascade), on relance un seul dé avec le bouton « Lancer le dé du défi ». Mur du dragon raté : le feu fait reculer de 3 cases.
- Île aux défis : défi final tenté dès l'arrivée au sommet (un 6 au dé) ; sinon, aux tours suivants, 6 ou plus avec ses dés, dé bonus compris.
- Île aux défis : l'éruption ne dure que jusqu'à la fin du tour, et les éruptions se cumulent (−4, −8, −12…).
- Île aux défis : en sortant du volcan, on revient à la case d'où l'on est tombé (plus de saut plus loin sur l'île).
- Île aux défis en 3D : île plus grande, cases espacées et posées sur des piliers (plus dans la montagne), caméra plus proche du joueur, dés bonus qui roulent et affichent leur résultat.
- Île aux défis : bien plus d'animations (palmiers, nuages, oiseaux, fumée et lave du volcan, défis animés, poussière à chaque saut, « +N / −N » qui s'envolent, boule à pointes qui dévale, confettis au sommet).
- Mini-jeux : barres de score qui glissent, scores qui sautent, confettis sur le gagnant de chaque manche et sur le podium.
- Alunissage simplifié : chute plus courte et plus lente, plus de carburant, jauge de vitesse verte/rouge avec « Freine ! ».
- Chrono à l'aveugle plus clair : objectif affiché en grand, explications pas à pas, temps plus courts (3 à 7,5 s), barre de progression, « trop tôt / trop tard » au résultat.
- Page de présentation : nouvelles images des modes en 3D (Île aux défis, Grande Roue, Bateau, Tour du monde) et des mini-jeux Alunissage et Chrono à l'aveugle.

## 0.11.0 — 10 novembre 2026
- Passage en 3D, première étape : l'Île aux défis devient une vraie île en pente, avec son chemin en spirale, ses six défis, le volcan qui gronde, les dés qui roulent au-dessus du joueur et la caméra qui le suit.
- Grande Roue en 3D : une roue de jeu télévisé sur une scène, avec ses picots, son clapet, la banque en pile de médailles et les joueurs alignés devant.
- Bateau d'équilibre en 3D : un voilier qui penche vraiment sur la mer ; on pose son personnage en touchant une place sur la vergue (rouge = risqué).
- Tour du monde en 3D : un globe qui tourne vers le joueur dont c'est le tour ; les cases possibles se touchent directement sur le globe.
- Les dés bonus du plateau ont enfin leur bonne couleur : or (1 à 6), argent (1 à 3), bronze (1 ou 2).
- Sans WebGL, ces modes restent jouables avec l'affichage 2D d'avant.
- Installeur Windows : correction de la construction du .msi.

## 0.10.1 — 10 novembre 2026
- Installeurs Windows (.msi), Linux (.deb) et Mac (.pkg) avec Node.js inclus, proposés sur la page de présentation à côté du .zip.
- La version installée se met à jour toute seule entre deux parties, puis se relance (profils conservés).
- La page /hote peut aussi installer la mise à jour d'un dossier .zip, sans passer par mettre-a-jour.bat.

## 0.10.0 — 10 novembre 2026
- Nouveau mode Île aux défis, fidèle au mode d'origine : 72 cases en spirale, dés bonus or/argent/bronze, double = un dé de plus, six défis (liane, mur du dragon, caisses ou tonneaux, volcan ou pas, boule à pointes, défi final à 6), volcan, éruption, statues, dino, tornade, OVNI, 1 contre tous et duels.
- Test d'amitié : 5 questions par défaut, comme le mode d'origine (ou 10, 15).
- Page de présentation : une capture pour chaque mode et pour chacun des 30 mini-jeux.
- Anciennes versions téléchargeables sur la page de présentation (figées, sans mise à jour automatique) ; la dernière version, qui se met à jour, reste proposée en premier.

## 0.9.0 — 9 novembre 2026
- Plateau plus proche de l'original : dés bonus sur tous les plateaux, or (1 à 6), argent (1 à 3) et bronze (1 ou 2).
- Plateau : défi final au sommet, un mini-jeu seul contre tous à gagner pour remporter la partie, sinon on redescend de 6 cases (désactivable en Personnalisé).
- Test d'amitié : un mini-jeu final de synchro, puis la révélation du taux d'amitié (0 à 100) de chaque duo.
- Salon : le choix du mode s'affiche en grille, plus lisible avec 11 modes.
- Petit écran : le bandeau des joueurs n'affiche plus que les avatars et scores des autres, pour tout voir sans défiler.

## 0.8.0 — 9 novembre 2026
- Le Loto devient le Bingo des copains : choix d'une grille de 16 personnages parmi 6, on coche soi-même le personnage tiré avant la boule suivante, 10 boules Mini-jeu, première ligne de 4 gagnante.
- Nouveau mode Trios : échange tes personnages avec ceux du centre pour aligner 3 tenues de la même couleur (couleurs cachées et joker arc-en-ciel), double trio à 10 points.
- Nouveau mode coopératif Bateau d'équilibre : les mini-jeux donnent des personnages petits ou gros à poser sur les vergues sans faire chavirer le bateau.
- Nouveau mode Paires cachées : memory de personnages en tenue sombre, cœurs, personnages qui changent de place et mini-jeu bonus tous les 3 tours.
- Nouveau mode Test d'amitié : « plutôt ceci ou cela ? » et « qui de nous… ? » en secret, mini-jeux synchro, affinité de chaque duo.

## 0.7.0 — 9 novembre 2026
- Tour du monde refait d'après le mode d'origine : la carte devient un réseau de chemins avec embranchements.
- Déplacement : on retourne une carte face cachée de la rangée commune (1 à 6) et on choisit sa case d'arrivée parmi celles en surbrillance.
- Voyage à thème de 3 destinations, avec la distance jusqu'à chacune toujours affichée ; un nouveau voyage commence quand les trois sont visitées.
- Les cartes de transport (Train, Taxi, Hélico, Avion…) s'achètent en boutique ou s'obtiennent en gare, et remplacent la carte de la rangée.

## 0.6.0 — 9 novembre 2026
- Nouveau mode Tour du monde : une carte du monde en boucle, 12 destinations, des cartes de transport et des photos-souvenirs à acheter.
- Mini-jeu de début de tour (10, 5, 3, 1 pièce et ordre de passage), boutiques, gares, aéroports, ports, petits boulots, surprises et 1 contre tous.
- Prolongations : la première photo achetée termine la partie.

## 0.5.0 — 4 novembre 2026
- Grande Roue refaite comme le mode d'origine : 500 médailles pour chacun et pour la banque, roue de 22 cases, 10 tours.
- Nouvelles cases : +300, −300, ½, Banque +500/+600/+800, Banque ×2/×3, Bataille, 1 contre tous, Duel et Chance (petite roue).
- La roue change trois fois au cours de la partie ; en fin de partie, le dernier choisit le mini-jeu des Batailles.
- Prolongations : la partie se termine sur la première Bataille.
- 2 nouveaux mini-jeux, 30 en tout : Chasse aux perles et Tour de cadeaux.

## 0.4.0 — 4 novembre 2026
- 4 nouveaux mini-jeux, 28 en tout.
- Ressort : la jauge rebondit de plus en plus vite et l'élan grandit ; saute au sommet, mais attendre est risqué.
- Puzzle express : retrouve la moitié droite qui complète l'image, une erreur bloque ta main un instant.
- Course de haies : saute chaque haie au bon moment, une haie renversée te coupe dans ton élan.
- Aiguillages : suis les rails des yeux et règle les 3 aiguillages pour mener le train à la bonne gare.

## 0.3.1 — 4 novembre 2026
- Serveur sur Proxmox : il installe tout seul les nouvelles versions publiées (vérification chaque heure), jamais pendant une partie en cours.
- Les mises à jour de sécurité de Debian et de Node.js s'installent aussi automatiquement dans le conteneur.

## 0.3.0 — 4 novembre 2026
- 4 nouveaux mini-jeux, 24 en tout.
- Zappeur fou : appuie dès que la chaîne demandée apparaît à la télé, une mauvaise chaîne bloque ta télécommande.
- Tirs au but : jauge de puissance et direction, la zone dorée est imparable, 5 tirs face à un gardien imprévisible.
- Alunissage : maintiens le moteur pour freiner et pose ta capsule en douceur sans gaspiller le carburant.
- Ballons volants : éclate les ballons de la couleur demandée, qui change en cours de partie.

## 0.2.0 — 4 novembre 2026
- RzParty se joue en ligne : page de présentation, bouton « Jouer » et téléchargement du serveur pour jouer chez soi.
- Les serveurs installés à la maison préviennent quand une nouvelle version sort ; mettre-a-jour.bat l'installe en gardant les profils.
- Page de l'hôte : nouvelle rubrique « Mise à jour » (installation en un clic sur un serveur installé avec git).
- Hébergement sur Proxmox : conteneur LXC créé en une commande, service qui démarre tout seul, configuration NGINX fournie.
- Nouveau mode Loto des copains : cartons de personnages, boule Mini-jeu, première ligne complète gagnante.
- Nouveau mode Quiz entre amis : une vedette répond en secret, les autres devinent sa réponse.
- Nouveau mode Bombe à mots : un mot de la catégorie pour passer la bombe, écrit ou dit à voix haute.
- 4 mini-jeux de timing : Grand tremplin, Liane folle, Pas comptés, Photo souvenir.

## 0.1.0 — octobre 2026
- Mode Survie : une suite de mini-jeux, avec vies ou score à atteindre.
- Mode Plateau : dés spéciaux, boutique, objets, embranchements, cases duel, ovni et événements, plateau personnalisé jusqu'à 2000 cases.
- Mode Grande Roue : médailles, banqueroute et cagnotte en jeu dans les mini-jeux.
- Équipes, bots aux caractères différents, profils et avatars personnalisables, records.
- 16 mini-jeux : réflexes, calcul, mémoire, piratage, labyrinthe, bombe, taupes, couleurs, coup d'œil, tri, escalier secret, chrono, va-et-vient, bandits, paires et visages.
- Écran commun avec téléphones en manettes, ou chacun son écran.
