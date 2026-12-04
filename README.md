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
  - `app.js` : la vidéo, le formulaire, l'animation de la carte et le partage
  - `config.js` : les réglages (adresse de l'API, vidéo, adresse de partage)
  - `france-data.js` : les contours des régions et des départements
  - `medias/` : la vidéo de sensibilisation et l'image d'aperçu pour le partage (`partage.jpg`)
  - `aller-plus-loin/` : la page « Aller plus loin : 5 moments avec Nina »
- `backend/` : l'application Java / Spring Boot. Elle sert le site, enregistre les points, et contient le tableau de bord de l'asso (`src/main/resources/static/admin`) et la page de connexion
- `Dockerfile` : la recette pour mettre le tout en ligne (voir [DEPLOIEMENT.md](DEPLOIEMENT.md))

## Lancer le projet en local

Il faut Java 21 ou plus et Maven.

```bash
cd backend
mvn spring-boot:run
```

Quand on voit `Started VeilleusesApplication`, tout tourne sur http://localhost:8080 :

- http://localhost:8080 : le site
- http://localhost:8080/aller-plus-loin/ : la page « Aller plus loin »
- http://localhost:8080/admin : le tableau de bord (compte de test `admin` / `veilleuses`)

Le terminal reste ensuite bloqué sur cette ligne : c'est normal, il faut le laisser ouvert (Ctrl+C pour l'arrêter). Les avertissements `sun.misc.Unsafe` au début viennent de Maven, on peut les ignorer.

Le backend sert lui-même les fichiers du dossier `frontend/` : il les recopie à chaque lancement. Après une modification du site, il faut donc arrêter et relancer `mvn spring-boot:run`.

À savoir :

- Les points sont enregistrés dans une base H2, dans `backend/data`. Pour repartir d'une carte vide, arrêter le serveur et supprimer ce dossier.
- Le navigateur se souvient du point qu'on a allumé et affiche directement « Votre point brille en… ». Pour refaire le parcours depuis le début, utiliser une fenêtre de navigation privée.
- Après une modification, recharger la page avec **Cmd+Shift+R** (Ctrl+Shift+R sur Windows), sinon le navigateur peut garder l'ancienne version.

### Pour travailler sur le site sans relancer Java à chaque fois

Garder le backend lancé, et ouvrir en plus le site avec un petit serveur sur le port 5500 :

```bash
cd frontend
python3 -m http.server 5500
```

Sur http://localhost:5500, le site utilise automatiquement l'API de http://localhost:8080, et il suffit de recharger la page après chaque modification. (Python sert juste à lancer ce petit serveur, le site lui-même est en HTML / CSS / JavaScript.)

### Avec des données d'exemple

Pour avoir une carte et un tableau de bord déjà remplis, lancer le backend avec le profil `demo` :

```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=demo
```

Le profil `demo` utilise une base en mémoire à part, effacée à l'arrêt du serveur, et affiche « données de démonstration » sous le compteur. C'est ce profil qui tourne sur la version démo en ligne.

## Tableau de bord de l'association

Quand le backend tourne, le tableau de bord est sur http://localhost:8080/admin (en ligne : `https://<adresse du site>/admin`). Si on n'est pas connecté, on arrive d'abord sur la page de connexion (http://localhost:8080/connexion), aux couleurs de la charte d'Ensemble pour la Petite Enfance.

Pour mettre le vrai logo sur la page de connexion : déposer le logo blanc dans `backend/src/main/resources/static/` (par exemple `logo-epe-blanc.svg`), puis suivre le commentaire « LOGO » dans `connexion.html`.

Compte par défaut, en local uniquement : `admin` / `veilleuses`. En ligne, l'identifiant et le mot de passe se règlent avec les variables d'environnement `ADMIN_UTILISATEUR` et `ADMIN_MOT_DE_PASSE` (voir [DEPLOIEMENT.md](DEPLOIEMENT.md)).

On y trouve :

- les chiffres clés : veilleuses au total, nouvelles veilleuses sur la période (comparées à la période d'avant), départements touchés, abonnés
- les veilleuses par jour (ou par semaine sur une longue période)
- une carte par département et un classement par région
- les 10 départements les plus actifs
- la liste des abonnés, avec une recherche et un bouton pour supprimer une adresse
- deux exports CSV : les e-mails (pour un outil d'envoi comme Brevo ou Mailchimp) et les points par jour et par département

La période (7 jours, 30 jours, 90 jours ou depuis le début) se choisit en haut de la page.

Avec le profil `demo` (voir plus haut), le tableau de bord est rempli de données fictives : les mêmes points par département que la carte de démonstration, 9 points en Outre-mer et 12 abonnés fictifs (adresses en `.test`).

## Les e-mails

Sur le site, l'e-mail reste facultatif. Pour qu'il soit enregistré, la personne doit cocher la case « J'accepte de recevoir par e-mail les actions de Maisons des 1000 jours ». Sans case cochée, l'e-mail n'est pas envoyé.

Pour chaque abonné, on garde l'adresse, la date du consentement et la version du texte de la case (pour pouvoir prouver le consentement si besoin). Si on modifie le texte de la case, il faut changer `VERSION_CONSENTEMENT` dans `Abonne.java`.

Les désinscriptions se gèrent dans l'outil d'envoi. Si quelqu'un demande à être supprimé, on le retire depuis le tableau de bord.

## La vidéo

Dans `config.js`, `videoSrc` donne le chemin vers la vidéo (mp4). Si c'est vide, une petite animation de 3 secondes la remplace.

Si la formation reste sur Genially, on peut mettre sur la dernière diapo un bouton qui renvoie vers `.../#fin` : la page s'ouvre directement sur le formulaire.

## Données personnelles

Pour chaque point, on garde seulement le département et la date. L'e-mail, s'il est donné, est stocké à part et n'est pas relié au point : même depuis le tableau de bord, on ne peut pas savoir qui a allumé quel point.

## Mise en ligne

Le guide pas à pas est dans [DEPLOIEMENT.md](DEPLOIEMENT.md) :

- **version démo** : tout le projet sur Render, avec le profil `demo` (gratuit, un seul compte, données d'exemple) ;
- **vrai site** : Render + une base PostgreSQL sur Neon, avec des comptes au nom de l'association.

## Charte graphique

Le site, le tableau de bord et la page de connexion suivent la charte d'Ensemble pour la Petite Enfance : police DM Sans, couleurs EPE 1 à 8, texte en bleu foncé (#265377) sur fond clair et en blanc sur fond bleu. Les couleurs sont regroupées en haut de `frontend/style.css` et de `backend/src/main/resources/static/admin/admin.css`.

Seule la carte garde ses propres couleurs (régions pastel, points, point rouge qui s'allume), pour rester lisible.

## Crédits

Contours de la carte : [france-geojson](https://github.com/gregoiredavid/france-geojson) (données IGN / INSEE, Licence Ouverte).
