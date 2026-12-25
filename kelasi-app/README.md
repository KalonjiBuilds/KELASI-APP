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

## Comptes de démonstration

Le jeu de démonstration peut être chargé avec `npm run db:seed` :

| Compte | Adresse e-mail | Mot de passe |
|---|---|---|
| Tuteur | `parent@kelasi.cd` | `demo2026` |
| Direction | `direction@kelasi.cd` | `demo2026` |
| Superadministrateur | `super@kelasi.cd` | `demo2026` |
| Comptable | `comptable@kelasi.cd` | `demo2026` |
| Surveillant | `surveillant@kelasi.cd` | `demo2026` |
| Enseignant | `enseignant1@kelasi.cd` | `demo2026` |

Code d’activation élève fictif : `M7K4P9` sur `/activation`.

Les comptes fictifs complets seront ajoutés lors de l’étape de données et d’authentification.

## Base de données

PostgreSQL démarre avec Docker sur le port 5432. Toutes les données métier sont reliées à une école via `schoolId`. Les migrations ajoutent également des politiques RLS PostgreSQL pour les élèves, frais et paiements.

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
- Les opérations privilégiées du superadministrateur seront journalisées.
