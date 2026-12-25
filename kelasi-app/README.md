# Kelasi App

Application fictive de suivi scolaire pour les écoles de RD Congo.

## Lancement

Prérequis : Node.js 20+, npm et Docker.

```bash
cd kelasi-app
npm install
cp .env.example .env
npm run db:up
npm run db:migrate
npm run db:generate
npm run dev
```

Ouvrez `http://localhost:3000`.

La connexion unique est disponible sur `/login` et redirige selon le rôle vers `/admin`, `/ecole` ou `/famille`.
Au premier login du compte `super@kelasi.cd`, configurez la double authentification en ajoutant l’URI `otpauth://` affiché dans une application d’authentification, puis saisissez le code à six chiffres.
En production, définissez `APP_SESSION_SECRET` avec une valeur aléatoire d’au moins 32 caractères ; l’application refuse désormais de signer des sessions ou de chiffrer les secrets 2FA avec une valeur de repli connue.

## Comptes de démonstration

Le jeu de démonstration peut être chargé avec `npm run db:seed` :

Tous les comptes ci-dessous utilisent le mot de passe `demo2026` :

| Profil | Adresse(s) e-mail |
|---|---|
| Tuteur | `parent@kelasi.cd`, `parent2@kelasi.cd`, `parent3@kelasi.cd` |
| Administration d’école | `direction@kelasi.cd` |
| Direction | `direction2@kelasi.cd` |
| Superadministrateur | `super@kelasi.cd` |
| Comptable | `comptable@kelasi.cd` |
| Surveillant | `surveillant@kelasi.cd` |
| Enseignant | `enseignant1@kelasi.cd` à `enseignant4@kelasi.cd` |

Code d’activation élève fictif : `M7K4P9` sur `/activation`.

## Inscriptions des élèves

Depuis l’espace École, ouvrez **Élèves** pour inscrire un élève à une classe de l’année active ou importer un CSV. Le fichier doit contenir les colonnes `prénom`, `nom`, `matricule` et `classe` (séparateur virgule ou point-virgule), jusqu’à 500 élèves et 1 Mo. L’import vérifie toutes les lignes avant la confirmation et annule l’ensemble en cas d’erreur. Les codes d’activation sont affichés une seule fois et expirent après 7 jours ; la famille les utilise sur `/activation` depuis son compte tuteur.

## Notes et bulletins

Dans l’espace École, **Notes** permet de configurer les cours et leurs maxima, puis de saisir une période entière pour une classe. Les modifications sont historisées ; il faut dépublier les bulletins concernés avant de modifier une note. **Bulletins** permet de vérifier les saisies, publier ou dépublier une période et générer les codes de vérification. Les familles ne voient que les périodes publiées sur **Résultats** et **Bulletins** ; le bulletin est imprimable et exportable en PDF.

En maternelle, la saisie utilise les appréciations « Acquis », « En cours » ou « À renforcer », sans note ni moyenne. Choix provisoires : les cours et maxima sont communs à l’école (pas encore configurés par cycle, option ou classe) et la saisie/publication est réservée à la direction, faute d’affectations enseignant-classe-cours permettant de vérifier les droits d’un enseignant.

## Présences, décisions et annonces

Le **Surveillant**, la **Direction** et l’**Administration** peuvent saisir les présences d’une classe pour une date de l’année active : arrivée, départ, retard, absence et justificatif. Les décisions (admission, ajournement, exclusion, sanction) sont enregistrées manuellement par la Direction ou l’Administration, avec date et motif ; elles ne sont jamais calculées automatiquement. Les actions sont journalisées.

La Direction ou l’Administration peut enregistrer une annonce en brouillon, puis la publier ou la retirer. Seules les annonces publiées apparaissent aux tuteurs et élèves dans leur espace. Les tuteurs peuvent choisir l’enfant concerné pour consulter ses présences et décisions.

## Base de données

PostgreSQL démarre avec Docker sur le port 5432. Toutes les données métier sont reliées à une école via `schoolId`. Les migrations ajoutent des politiques RLS PostgreSQL, notamment pour les élèves, présences, décisions, annonces, frais et paiements.

## Scripts utiles

- `npm run dev` : serveur Next.js
- `npm run build` : compilation de production
- `npm run lint` : contrôle ESLint
- `npm run db:up` : démarrer PostgreSQL
- `npm run db:down` : arrêter PostgreSQL
- `npm run db:migrate` : créer/appliquer une migration Prisma
- `npm run db:generate` : générer le client Prisma
- `npm run db:seed` : charger les données fictives
- `npm test` : tests RLS et matrice des droits
- `TEST_HTTP_BASE_URL=http://localhost:3000 npm test` : ajoute les tests HTTP des routes protégées (serveur et base démarrés)
- `npm run test:load` : mesure sur la base de test séparée
- `BACKUP_PASSWORD=... npm run backup` : sauvegarde PostgreSQL chiffrée AES-256
- `BACKUP_PASSWORD=... npm run restore -- backups/fichier.sql.enc` : restauration testée

## Base de test et mesure de charge

La base séparée écoute sur le port 5433 :

```bash
docker compose up -d postgres_test
TEST_DATABASE_URL="postgresql://kelasi:kelasi@localhost:5433/kelasi_test" npm run test:load
```

Le script génère 300 écoles et environ 100 000 élèves fictifs.

## Sécurité

- Vérifications serveur obligatoires sur les routes sensibles.
- RLS PostgreSQL activée dans les migrations.
- L’application doit utiliser un rôle PostgreSQL applicatif sans privilège de contournement RLS.
- Les changements de profil et de statut des écoles sont journalisés.
- La double authentification TOTP du superadministrateur protège les secrets avec AES-GCM et refuse la réutilisation d’un code.
