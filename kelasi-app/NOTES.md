# Notes Kelasi App

Dernière mise à jour : 25 décembre 2026

## Ce qui est fait

- Projet Next.js App Router créé dans `kelasi-app/`.
- TypeScript, Tailwind CSS et `lucide-react` configurés.
- Interface responsive inspirée du thème demandé :
  - barre latérale fixe/repliable ;
  - barre supérieure ;
  - menu mobile en bas ;
  - cartes, tableaux, badges, chronologie et états visuels.
- Polices `Playfair Display` et `Source Serif 4`.
- Connexion par mot de passe haché avec bcrypt.
- Sessions sécurisées HTTP-only avec durée limitée.
- Redirection vers les espaces selon les rôles.
- PostgreSQL avec Docker Compose.
- Prisma avec migrations.
- Modèles principaux ajoutés : écoles, utilisateurs, rôles, élèves, tuteurs, années scolaires, classes, inscriptions, matières, notes, historiques de notes, bulletins, présences, décisions, frais, paiements et journal d’audit.
- RLS PostgreSQL configurée pour isoler les données par `school_id`.
- Rôle applicatif `kelasi_app` séparé du propriétaire administratif de la base.
- Code d’activation élève à usage unique avec expiration.
- L’élève peut être activé comme compte personnel.
- Deux écoles, 20 élèves fictifs et comptes de démonstration ont été ajoutés au seed.
- Tableau de bord parent connecté aux données PostgreSQL.
- Page des résultats avec période, moyenne, graphique d’évolution et pagination.
- Bulletins avec impression A4, export PDF et code de vérification.
- Présences avec arrivée, départ, retards, absences et justificatifs.
- Décisions scolaires manuelles dans une chronologie.
- Frais CDF/USD séparés par devise.
- Historique des paiements et reçus PDF.
- Bouton de paiement en ligne désactivé avec libellé « Bientôt disponible ».
- Espace Direction/école avec élève, classes, sous-comptes et statistiques.
- Espace Superadministrateur avec statistiques globales, activation/suspension des écoles et journal d’actions.
- Matrice de droits vérifiée pour les différents rôles.
- Questionnaire RIASEC original.
- Tests courts logique, langue, mathématiques et sciences.
- Compatibilité par filière avec formule explicite et limitation des résultats.
- Base de charge séparée sur le port 5433.
- Script de charge validé avec 300 écoles et exactement 100 000 élèves.
- Sauvegarde PostgreSQL chiffrée AES-256 et restauration testées.
- `npm run lint` fonctionne.
- `npm test` passe 7 tests.
- `npm run build` passe.
- Les routes parent principales répondent toutes HTTP 200.

## Ce qui n’est pas terminé

- Authentification 2FA complète du Superadministrateur.
- Création complète du premier compte de chaque nouvelle école depuis une interface.
- Création et gestion exhaustives des sous-comptes avec interface finale.
- Saisie complète des notes, présences et décisions depuis les espaces École/enseignant/surveillant.
- Gestion complète des annonces et du calendrier.
- Gestion complète des classes avec affectations détaillées.
- Paiement en ligne réel.
- Pièces justificatives de présence réellement téléversées.
- Import/export CSV ou Excel.
- Sauvegarde automatique planifiée en production.
- Restauration automatique en interface administrateur.
- Résultat d’orientation enregistré de façon persistante en base pour tous les utilisateurs.
- Vérification publique complète du code de bulletin.
- Démo complète des 4 enseignants, 3 parents, 1 comptable, 1 surveillant, 1 direction et 1 superadministrateur en README/données.
- Mesures de performance documentées sur la base de charge.
- Tests automatisés couvrant tous les rôles et toutes les routes mutantes.
- Endurance réelle des sessions, limitation de tentatives et gestion des utilisateurs suspendus.

## Ce que je fais actuellement

- Je documente uniquement l’état actuel dans ce fichier.
- Je ne modifie pas les fonctionnalités ni les fichiers applicatifs.
- Le serveur de développement peut rester actif sur `http://localhost:3000`.
- PostgreSQL local et la base de charge séparée ont été démarrés via Docker pendant les validations.

## Prochaine étape

- Poursuivre avec les finitions demandées sans ajouter de fonctionnalités hors périmètre.
- Vérifier et compléter les données de démonstration pour tous les profils annoncés.
- Ajouter les tests de droits HTTP complets pour chaque rôle.
- Ajouter les écrans manquants de calendrier, annonces et gestion détaillée des classes.
- Puis finaliser les sauvegardes automatiques, les pièces justificatives et les documents.
