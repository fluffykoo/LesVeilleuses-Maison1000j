# Mettre Les Veilleuses en ligne

Tout le projet tourne dans **un seul service** Render, construit à partir du `Dockerfile` à la racine du dépôt : le site, l'API, le tableau de bord et la page de connexion sont à la même adresse.

| Adresse | Ce qu'on y trouve |
|---|---|
| `https://les-veilleuses.onrender.com` | le site public |
| `https://les-veilleuses.onrender.com/aller-plus-loin/` | la page « Aller plus loin » |
| `https://les-veilleuses.onrender.com/admin` | le tableau de bord de l'association |

Il y a deux façons de le mettre en ligne :

1. **La version démo** (partie 1) : gratuite, un seul compte (Render), carte et tableau de bord déjà remplis de données d'exemple. Pour présenter le projet.
2. **Le vrai site** (partie 2) : Render + une base de données sur Neon, pour que les données soient conservées. Pour l'ouverture au public.

On peut passer de l'une à l'autre en changeant seulement des réglages sur Render.

---

## Partie 1 — La version démo

Ce qui se passe en démo :

- le serveur tourne avec le profil `demo` : une base en mémoire, remplie au démarrage avec les données d'exemple ;
- le site affiche « données de démonstration » sous le compteur ;
- ce que l'on teste (points allumés, e-mails) est **effacé** quand le serveur redémarre ou s'endort, et le site repart avec les données d'exemple ;
- sur l'offre gratuite, le serveur s'endort après 15 minutes sans visite et met environ une minute à se réveiller.

### 1. Créer le service sur Render

1. Sur https://render.com, créer un compte (avec GitHub, c'est le plus simple) et autoriser Render à lire le dépôt.
2. **New → Web Service**, puis choisir le dépôt `LesVeilleuses-Maison1000j`.
3. Réglages :
   - **Name** : `les-veilleuses` (donne l'adresse `https://les-veilleuses.onrender.com`)
   - **Branch** : `main`
   - **Root Directory** : laisser vide (le `Dockerfile` est à la racine)
   - **Language / Runtime** : Docker
   - **Region** : Frankfurt
   - **Instance Type** : Free
4. **Environment Variables** :

   | Nom | Valeur |
   |---|---|
   | `SPRING_PROFILES_ACTIVE` | `demo` |
   | `ADMIN_UTILISATEUR` | l'identifiant du tableau de bord, par ex. `asso` |
   | `ADMIN_MOT_DE_PASSE` | un mot de passe que vous transmettez à l'asso en privé (pas celui du README) |

5. Dans **Advanced**, mettre **Health Check Path** : `/api/points`.
6. **Create Web Service**. La première construction prend 5 à 10 minutes. Elle est terminée quand les logs affichent `Started VeilleusesApplication`.

Si le nom `les-veilleuses` est déjà pris, Render donne une adresse un peu différente : la noter, et la reporter dans `frontend/index.html` (lignes `og:url` et `og:image`, voir « Aperçu des liens partagés »).

### 2. Vérifier

1. `https://les-veilleuses.onrender.com` : la carte est remplie, le compteur indique « données de démonstration », la vidéo se lit.
2. Faire le parcours : vidéo, code postal, case cochée avec un e-mail. Le point s'allume, puis le bloc « Faites passer le mot » apparaît.
3. `https://les-veilleuses.onrender.com/aller-plus-loin/` s'ouvre, et « Retour à l'accueil » ramène au site.
4. `https://les-veilleuses.onrender.com/admin` mène à la page de connexion. Avec l'identifiant et le mot de passe de l'étape 1, le tableau de bord est rempli, et le point et l'e-mail de l'étape 2 y apparaissent.
5. Coller l'adresse du site dans WhatsApp (ou dans https://developers.facebook.com/tools/debug/) : l'aperçu doit montrer le titre, le texte et l'image.

### 3. Partager avec l'association

Envoyer :

- l'adresse du site ;
- l'adresse du tableau de bord (`/admin`), avec l'identifiant et le mot de passe **en privé** (pas dans un message de groupe) ;
- deux précisions : la première ouverture peut prendre une minute, et les essais s'effacent régulièrement.

Pour éviter l'attente d'une minute pendant une présentation, ouvrir le site cinq minutes avant.

---

## Partie 2 — Le vrai site (plus tard)

Quand l'asso valide, on garde le même service Render et on lui ajoute une base de données.

### Préparer la passation

Le site est livré à l'association : les comptes doivent être **à son nom**.

1. Une adresse e-mail de l'asso pour créer les comptes.
2. Une **organisation GitHub** de l'asso, dans laquelle on transfère le dépôt (Settings du dépôt → Danger Zone → Transfer ownership).
3. Des comptes Render et Neon créés avec cette adresse.
4. Les mots de passe rangés dans le gestionnaire de mots de passe de l'asso, jamais dans le dépôt.

### La base de données sur Neon

1. Sur https://neon.com, créer un projet `les-veilleuses`, région **Europe (Frankfurt)**.
2. Cliquer sur **Connect** et **décocher « Connection pooling »**. Neon affiche une adresse de ce type :
   ```
   postgresql://neondb_owner:MOTDEPASSE@ep-cool-name-123456.eu-central-1.aws.neon.tech/neondb?sslmode=require
   ```
3. En tirer trois valeurs :
   - `DATABASE_URL` = `jdbc:postgresql://` + ce qui vient après le `@`, par exemple `jdbc:postgresql://ep-cool-name-123456.eu-central-1.aws.neon.tech/neondb?sslmode=require`
   - `DATABASE_USER` = ce qui est entre `//` et `:`, ici `neondb_owner`
   - `DATABASE_PASSWORD` = ce qui est entre `:` et `@`, ici `MOTDEPASSE`

Les tables se créent toutes seules au premier démarrage.

### Passer le service Render en « vrai site »

Render → le service → **Environment** :

| Nom | Valeur |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `DATABASE_URL` | celle de Neon (qui commence par `jdbc:postgresql://`) |
| `DATABASE_USER` | celui de Neon |
| `DATABASE_PASSWORD` | celui de Neon |
| `ADMIN_UTILISATEUR` | l'identifiant du tableau de bord |
| `ADMIN_MOT_DE_PASSE` | un mot de passe long (au moins 16 caractères) |

Enregistrer : Render redémarre le service. La carte repart vide, et le compteur n'affiche plus « données de démonstration ».

### Choisir l'offre

| | Gratuite | Starter |
|---|---|---|
| Coût | 0 € | 7 $ par mois sur Render (Neon reste gratuit) |
| Après 15 min sans visite | le site s'endort, et la visite suivante attend environ 1 minute | toujours rapide |
| Pour qui | tests, démonstrations, phase pilote | campagne ouverte au public |

On change d'offre dans Render → le service → Settings → Instance Type, sans rien perdre : les données sont sur Neon.

Hébergement 100 % français possible : Clever Cloud fait tourner les applications Java et propose des bases PostgreSQL, sur des serveurs en France. C'est plus cher : à chiffrer avec leur simulateur si l'asso y tient.

---

## Bon à savoir

### Aperçu des liens partagés

Quand on colle l'adresse du site dans WhatsApp ou sur les réseaux, l'aperçu (titre, texte, image `frontend/medias/partage.jpg`) vient des lignes `og:` de `frontend/index.html`. Les lignes `og:url` et `og:image` contiennent l'adresse complète du site : la changer si l'adresse n'est pas `https://les-veilleuses.onrender.com` (nom pris, ou nom de domaine de l'asso).

### Nom de domaine (facultatif)

Pour une adresse comme `veilleuses.asso.fr` :

1. Render → le service → **Settings → Custom Domains** → ajouter `veilleuses.asso.fr`.
2. Chez le gestionnaire du nom de domaine de l'asso, créer l'enregistrement DNS indiqué par Render (en général un `CNAME` vers `les-veilleuses.onrender.com`).
3. Render active le HTTPS tout seul. Penser à mettre la nouvelle adresse dans les lignes `og:` de `frontend/index.html`.

### Au quotidien

- **Mettre à jour le site** : push sur `main`, Render reconstruit et redéploie en quelques minutes.
- **Changer le mot de passe du tableau de bord** : Render → Environment → `ADMIN_MOT_DE_PASSE` → enregistrer.
- **Récupérer les e-mails** : tableau de bord → « Exporter les e-mails (CSV) ».

### Avant d'annoncer le vrai site

- [ ] Comptes GitHub, Render et Neon au nom de l'asso, mots de passe transmis
- [ ] Profil `prod` et base Neon branchée (partie 2)
- [ ] Mot de passe du tableau de bord long et unique
- [ ] Pages Mentions légales et Données personnelles créées (les liens du pied de page pointent encore vers `#`)
- [ ] Version finale de la vidéo dans `frontend/medias/` et dans `videoSrc` (`frontend/config.js`)
- [ ] Vrai logo sur la page de connexion
- [ ] Adresse définitive dans les lignes `og:` de `frontend/index.html`
- [ ] Offre Render choisie (gratuite ou Starter)
