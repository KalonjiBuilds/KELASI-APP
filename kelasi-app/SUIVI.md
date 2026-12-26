# Suivi du projet Kelasi

Dernière mise à jour : 2026-12-26

## État

- PROMPT.md est absent du dépôt et de l’historique Git.
- La section « Méthode » avec ses 8 étapes ne peut pas être comparée précisément.
- Le fichier de maquette CTEB existe dans `design/bulletin-7e-CTEB.html.html`.
- Une modification locale existait déjà dans `prisma/schema.prisma`; elle est conservée.

## Fait

- Inventaire du projet Next.js, Prisma, API, composants, tests et migrations.
- Vérification des écrans de notes, de publication, de bulletins familiaux et de vérification.
- Vérification du rôle, de la matrice d’accès, des sessions, du 2FA et du RLS.
- Identification des écarts principaux entre les données, l’application et la maquette CTEB.

## En cours

- Alignement de l’application avec les exigences vérifiables du projet.
- Validation de l’intégration du nouveau modèle de bulletin présent dans le schéma Prisma.

## À faire

- [ ] Retrouver ou fournir PROMPT.md afin de vérifier les 8 étapes exactes.
- [ ] Ajouter une migration PostgreSQL et les politiques RLS pour les modèles de bulletin déjà présents.
- [ ] Aligner les périodes CTEB sur quatre périodes.
- [ ] Corriger l’accès enseignant aux notes si les rôles annoncés l’exigent.
- [ ] Exécuter lint, tests et build.

## Prochaine étape

1. Préparer la migration des modèles de bulletin.
2. Corriger les écarts de période.
3. Renforcer les contrôles de sécurité vérifiables.
4. Mettre à jour les tests concernés.
5. Valider lint, tests et build.
