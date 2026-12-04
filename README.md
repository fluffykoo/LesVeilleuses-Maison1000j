# Les Veilleuses

Prototype du site de campagne de Maisons des 1000 jours. On regarde une vidéo de formation, on donne son code postal, et un point s'allume sur la carte de France.

## Aperçu

| Page d’accueil | Site en mode nuit |
|:---:|:---:|
| <img src="images/s_day_top.png" alt="Page d’accueil des Veilleuses en mode jour" width="420"> | <img src="images/s_night_bot.png" alt="Carte des veilleuses en mode nuit" width="420"> |

| Connexion à l’administration | Tableau de bord de l’association |
|:---:|:---:|
| <img src="images/login.png" alt="Page de connexion à l’administration" width="420"> | <img src="images/d_new_top.png" alt="Tableau de bord des veilleuses" width="420"> |

## Les fichiers

- `frontend/` : le site
  - `index.html`, `style.css` : la page
  - `app.js` : la vidéo, le formulaire et l'animation de la carte
  - `config.js` : les réglages (mode de test et vidéo)
  - `france-data.js` : les contours des régions et des départements
- `backend/` : l'API en Java / Spring Boot qui enregistre les points, et le tableau de bord de l'asso (`src/main/resources/static/admin`)
- `medias/` : la vidéo de sensibilisation et l'image d'aperçu pour le partage (`partage.jpg`)
- `aller-plus-loin/` : la page « Aller plus loin : 5 moments avec Nina »

## Deux façons de tester

Le choix se fait avec une seule ligne dans `frontend/config.js` : `apiUrl`.

| | Option 1 : mode démo | Option 2 : avec le backend |
|---|---|---|
| Réglage | `apiUrl: null,` | `apiUrl: 'http://localhost:8080',` |
| À lancer | le site seulement | le site + le backend |
| Points sur la carte | inventés, déjà remplis | les vrais points enregistrés (carte vide au départ) |
| Mon point | s'affiche pendant l'animation, disparaît au rechargement | enregistré, toujours là au rechargement |
| Pour quoi faire | montrer le prototype | tester l'enregistrement |

Pour savoir dans quel mode on est, il suffit de regarder sous le compteur : en mode démo, c'est écrit « données de démonstration ».

Après chaque changement dans `config.js`, recharger la page avec **Cmd+Shift+R** (Ctrl+Shift+R sur Windows), sinon le navigateur garde l'ancienne version.

### Option 1 : mode démo

Rien d'autre à installer. Dans `config.js`, mettre `apiUrl: null,`, puis lancer un serveur local dans `frontend` :

```bash
cd frontend
python3 -m http.server 5500
```

et ouvrir http://localhost:5500. L'extension Live Server de VS Code marche aussi. Python sert juste à lancer ce petit serveur, le site lui-même est en HTML / CSS / JavaScript.

### Option 2 : avec le backend

Il faut Java 21 ou plus et Maven. On utilise deux terminaux.

Terminal 1, le backend :

```bash
cd backend
mvn spring-boot:run
```

Quand on voit `Started VeilleusesApplication`, le serveur tourne sur le port 8080. Le terminal reste ensuite bloqué sur cette ligne : c'est normal, il faut le laisser ouvert (Ctrl+C pour l'arrêter). Les avertissements `sun.misc.Unsafe` au début viennent de Maven, on peut les ignorer.

Pour vérifier que l'API répond : http://localhost:8080/api/points doit afficher quelque chose comme `{"departements":{},"outreMer":0,"total":0}`.

Terminal 2, le site : dans `config.js`, mettre `apiUrl: 'http://localhost:8080',`, puis lancer le serveur du site comme dans l'option 1 et ouvrir http://localhost:5500.

À savoir :

- Les points sont enregistrés dans une base H2, dans `backend/data`. Pour repartir d'une carte vide, arrêter le serveur et supprimer ce dossier.
- Le navigateur se souvient du point qu'on a allumé et affiche directement « Votre point brille en… ». Pour refaire le parcours depuis le début, utiliser une fenêtre de navigation privée.
- Repasser en `apiUrl: null` ne supprime pas les points enregistrés : on les retrouve en remettant l'adresse du backend.

## Tableau de bord de l'association

Quand le backend tourne, le tableau de bord est sur http://localhost:8080/admin. Si on n'est pas connecté, on arrive d'abord sur la page de connexion (http://localhost:8080/connexion), aux couleurs de la charte d'Ensemble pour la Petite Enfance.

Pour mettre le vrai logo sur la page de connexion : déposer le logo blanc dans `backend/src/main/resources/static/` (par exemple `logo-epe-blanc.svg`), puis suivre le commentaire « LOGO » dans `connexion.html`.

Compte par défaut : `admin` / `veilleuses`. Il se change dans `backend/src/main/resources/application.properties`, ou avec les variables d'environnement `ADMIN_UTILISATEUR` et `ADMIN_MOT_DE_PASSE`. À changer avant toute mise en ligne.

On y trouve :

- les chiffres clés : veilleuses au total, nouvelles veilleuses sur la période (comparées à la période d'avant), départements touchés, abonnés
- les veilleuses par jour (ou par semaine sur une longue période)
- une carte par département et un classement par région
- les 10 départements les plus actifs
- la liste des abonnés, avec une recherche et un bouton pour supprimer une adresse
- deux exports CSV : les e-mails (pour un outil d'envoi comme Brevo ou Mailchimp) et les points par jour et par département

La période (7 jours, 30 jours, 90 jours ou depuis le début) se choisit en haut de la page.
### Tableau de bord avec des données d'exemple

Pour montrer le tableau de bord sans vraies données, lancer le backend avec le profil `demo` :

```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=demo
```

Puis ouvrir http://localhost:8080/admin et se connecter avec `admin` / `veilleuses`. Ce profil utilise une base en mémoire à part, effacée à l'arrêt du serveur. Elle contient les mêmes points par département que la carte de démonstration, 9 points en Outre-mer et 12 abonnés fictifs (adresses en `.test`). Rien n'est ajouté à la base locale habituelle ni à la base en ligne.

## Les e-mails

Sur le site, l'e-mail reste facultatif. Pour qu'il soit enregistré, la personne doit cocher la case « J'accepte de recevoir par e-mail les actions de Maisons des 1000 jours ». Sans case cochée, l'e-mail n'est pas envoyé.

Pour chaque abonné, on garde l'adresse, la date du consentement et la version du texte de la case (pour pouvoir prouver le consentement si besoin). Si on modifie le texte de la case, il faut changer `VERSION_CONSENTEMENT` dans `Abonne.java`.

Les désinscriptions se gèrent dans l'outil d'envoi. Si quelqu'un demande à être supprimé, on le retire depuis le tableau de bord.

## La vidéo

Dans `config.js`, `videoSrc` donne le chemin vers la vidéo (mp4). Si c'est vide, une petite animation de 3 secondes la remplace.

Si la formation reste sur Genially, on peut mettre sur la dernière diapo un bouton qui renvoie vers `.../#fin` : la page s'ouvre directement sur le formulaire.

## Données personnelles

Pour chaque point, on garde seulement le département et la date. L'e-mail, s'il est donné, est stocké à part et n'est pas relié au point : même depuis le tableau de bord, on ne peut pas savoir qui a allumé quel point.

## Charte graphique

Le site, le tableau de bord et la page de connexion suivent la charte d'Ensemble pour la Petite Enfance : police DM Sans, couleurs EPE 1 à 8, texte en bleu foncé (#265377) sur fond clair et en blanc sur fond bleu. Les couleurs sont regroupées en haut de `frontend/style.css` et de `backend/src/main/resources/static/admin/admin.css`.

Seule la carte garde ses propres couleurs (régions pastel, points, point rouge qui s'allume), pour rester lisible.

## Crédits

Contours de la carte : [france-geojson](https://github.com/gregoiredavid/france-geojson) (données IGN / INSEE, Licence Ouverte).
