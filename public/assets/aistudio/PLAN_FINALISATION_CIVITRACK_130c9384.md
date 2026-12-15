# CiviTrack — Plan directeur de finalisation

> Document maître de suivi, à maintenir jusqu'à la livraison complète. Il couvre la reprise des maquettes HTML, leur conversion JavaFX, l'intégration au Backend, la base de données, les tests, la sécurité, la documentation, Git et le déploiement.

- Branche d'intégration : `test`
- Branche source des maquettes : `interface/html` (conservée intacte)
- Branche principale : `main` (ne pas modifier directement)
- Dernière vérification du dépôt : 14 décembre 2026
- PR #28 : conserver en Draft jusqu'à validation explicite de ses dépendances et tests.

---

## 1. Définition de la fin du projet

CiviTrack sera considéré comme terminé lorsque :
- [ ] Les maquettes et leur design system sont archivés, classés et traçables.
- [ ] Tous les écrans et sous-flux de l'inventaire officiel sont couverts par JavaFX ou un composant partagé identifié.
- [ ] L'application JavaFX est structurée, navigable, responsive au redimensionnement et utilisable au clavier.
- [ ] Les écrans utilisent le Backend HTTP réel, pas des données fictives présentées comme réelles.
- [ ] Les règles métier, rôles, permissions, transactions et contraintes sont appliqués côté Backend/Services.
- [ ] Les opérations métier principales fonctionnent de bout en bout avec MySQL et stockage privé.
- [ ] Les tests unitaires, DAO/SQL, HTTP, intégration, UI, sécurité, performance et recette sont exécutés.
- [ ] CI verte, documentation complète, configuration reproductible et packaging testés.
- [ ] Les limites restantes sont connues, écrites et acceptées.
- [ ] Une autre personne peut cloner, configurer, compiler, lancer et tester le projet.

Un écran qui s'affiche n'est pas une fonctionnalité terminée. Une compilation réussie ne prouve ni l'intégration HTTP, ni la sécurité, ni le comportement métier.

## 2. État du dépôt et points importants

### Branches
| Branche | Rôle |
|---|---|
| `main` | principale, à préserver |
| `test` | intégration et validation |
| `interface/html` | source des maquettes et de leur audit |

Les interfaces sont copiées dans `test` sous `Interface/`. La branche source `interface/html` doit rester intacte.

### Éléments déjà présents sur `test`
- Modèles métier Java et enums.
- DAO interfaces et implémentations JDBC.
- Gestionnaire de transactions JDBC.
- Services métier : création de signalement, notifications, pièces jointes, questionnaire, géographie, authentification et autres.
- Backend HTTP et routes métier, création de signalement et pièces jointes.
- DDL MySQL 8.4, migrations 02 et 03, tests d'intégrité.
- UML : Architecture V2, Classes V14, Use Case V13, Control Flow V12.
- Tests Java et workflows GitHub Actions.
- Maven configuré avec Java 27, MySQL Connector/J 9.6.0 et Jackson 2.20.1.

Réutiliser ces composants. Ne pas créer une deuxième implémentation de modèles, DAO ou Services sans raison documentée.

### PR #28
- Ouverte, Draft, non fusionnée.
- Branche : `feature/backend-signalement-creation-api`, base `test`.
- Routes de création de signalement et de définition active du questionnaire.
- Sa description mentionne encore l'intégration de l'upload des pièces jointes dans la même requête idempotente, en coordination avec la PR #27.
- **Garder Draft.** Ne pas la passer Ready ni la fusionner sans comparaison avec le HEAD de `test`, résolution des dépendances, tests complets et approbation explicite.
- Contrôler : parcours anonyme et citoyen, ownership issu de la session, idempotence, upload, transaction atomique, sécurité, tests HTTP/MySQL et CI.

### PR #29
- Fermée et non fusionnée (`merged=false`).
- Branche : `feature/login-javafx-design`, base `test`.
- Première reprise JavaFX du design de connexion.
- Ne pas considérer ce travail comme présent dans `test`. Examiner son diff et ses fichiers. Si le travail est réutilisable, le reprendre proprement dans une nouvelle branche/PR vers `test`, après vérification de l'architecture et des dépendances.

## 3. Organisation des interfaces transférées

Les fichiers HTML sont copiés, pas supprimés de la branche source.

```text
Interface/
├── Public/        # connexion, inscription, carte, détails publics,
│                  # création signalement, suivi anonyme
├── Citizen/       # dashboard, mes signalements, détails citoyen
├── Agent/         # dashboard, signalements du service,
│                  # détails intervention, statistiques service
├── Admin/         # dashboard, All Reports, affectations, contestations,
│                  # services, agents, zones, statistiques globales
├── Shared/        # notifications, profil, application shell
├── Design-System/ # design system Markdown et planche HTML
└── Audit/         # registre d'audit des interfaces
Documentation/
└── PLAN_FINALISATION_CIVITRACK.md
```

Inventaire de travail : 24 écrans autonomes (Public 6, Citizen 5, Agent 5, Admin 8). Les onglets, dialogues, drawers et sections ne sont pas artificiellement comptés comme écrans : Validation Queue est un onglet dans All Reports, Competencies dans Services, préférences dans Profile, historique dans les détails, etc. Vérifier l'inventaire officiel complet avant de déclarer la couverture terminée.

Pour chaque écran, suivre séparément : spécification, génération HTML, audit, correction éventuelle, validation visuelle, conversion JavaFX, intégration API, tests et recette. La présence d'un fichier ne signifie pas que l'écran est audité ou validé.

## 4. Architecture cible

Architecture à respecter :

```text
JavaFX Client → Backend HTTP/API → Services métier → DAO JDBC
                                      ↓
                               MySQL + stockage privé
```

Le client JavaFX ne doit jamais accéder directement aux DAO/JDBC ou décider seul des permissions. Le Backend reste l'autorité.

### Arborescence cible indicative

À adapter après inspection des packages existants. Ne pas déplacer tout le projet uniquement pour obtenir cette forme.

```text
src/
├── main/
│   ├── java/tn/civitrack/
│   │   ├── CiviTrackApplication.java
│   │   ├── config/
│   │   ├── navigation/
│   │   ├── presentation/
│   │   │   ├── shared/
│   │   │   ├── publicspace/
│   │   │   ├── citizen/
│   │   │   ├── agent/
│   │   │   └── admin/
│   │   ├── controller/
│   │   ├── viewmodel/
│   │   ├── client/          # HTTP, JSON, erreurs, authentification
│   │   ├── service/         # services API côté client
│   │   ├── session/
│   │   └── util/
│   └── resources/
│       ├── fxml/{shared,public,citizen,agent,admin}/
│       ├── css/{tokens,base,components,screens}/
│       ├── images/
│       ├── icons/
│       └── fonts/
└── test/java/
    ├── unit/
    ├── controller/
    ├── client/
    ├── navigation/
    └── integration/
```

Les packages existants `model`, `service`, `dao`, `backend`, `config` et leur source layout doivent être préservés tant qu'une migration contrôlée n'est pas décidée. Une migration de packages doit rechercher tous les imports, rester atomique et être suivie de tests.

### Responsabilités
| Couche | Responsabilité |
|---|---|
| FXML / View | structure visuelle |
| CSS | design system JavaFX |
| Controller / ViewModel | état d'écran et orchestration UI |
| Navigator | navigation et garde UX par rôle |
| API Client | HTTP, JSON, session, timeout, erreurs |
| Backend HTTP | routes, DTO, authentification |
| Services métier | règles, autorisations, transactions |
| DAO JDBC | persistance |
| MySQL / stockage privé | données et fichiers |

### Fondation JavaFX
- [ ] Choisir la version OpenJFX compatible avec JDK 27.
- [ ] Ajouter Controls, FXML et dépendances réellement nécessaires dans Maven.
- [ ] Configurer le lancement reproductible (plugin Maven ou procédure documentée).
- [ ] Décider explicitement si `module-info.java` est utilisé.
- [ ] Configurer FXML, CSS, images, icônes et polices.
- [ ] Vérifier build et lancement sur les systèmes cibles.
- [ ] Ne pas ajouter de dépendances graphiques superflues.

## 5. Conversion des maquettes HTML en JavaFX

Conversion progressive, écran par écran. Ne pas convertir mécaniquement les balises HTML en FXML.

Pour chaque écran :
1. Lire la spécification officielle et les règles métier.
2. Lire le HTML et le registre d'audit.
3. Identifier les composants partagés.
4. Reproduire la hiérarchie et le layout en FXML/JavaFX.
5. Traduire les tokens du design system en CSS JavaFX.
6. Remplacer les données de démonstration par des DTO API, ou les marquer comme fixtures.
7. Prévoir loading, empty, error, success et permission denied.
8. Brancher les actions sur le client HTTP.
9. Vérifier clavier, focus, validation, accessibilité et redimensionnement.
10. Comparer visuellement avec la maquette.
11. Ajouter les tests et mettre à jour la matrice de couverture.

### Ordre recommandé
**UI-0 Fondation**
- [ ] Application JavaFX, fenêtre principale, thème, navigation.
- [ ] Shell partagé : sidebar, topbar, breadcrumbs, menu profil, notifications.
- [ ] Composants communs : champs, boutons, tableaux, badges, dialogues, toasts, loaders.

**UI-1 Public**
- [ ] Connexion et inscription citoyen.
- [ ] Carte publique et détails publics.
- [ ] Création de signalement, wizard complet.
- [ ] Suivi anonyme.

**UI-2 Citizen**
- [ ] Dashboard, mes signalements, détails.
- [ ] Notifications, profil et onglets.

**UI-3 Agent**
- [ ] Dashboard, signalements du service.
- [ ] Interventions, détails, statistiques.

**UI-4 Admin**
- [ ] Dashboard, All Reports et Validation Queue.
- [ ] Affectations, contestations, services, agents.
- [ ] Zones géographiques et statistiques globales.

**UI-5 Transversal**
- [ ] Dialogues, confirmations, erreurs réseau.
- [ ] Expiration de session, logout.
- [ ] Upload/download des pièces jointes.

### Règles UI
- Pas de fausses données présentées comme données réelles.
- Pas de bouton qui prétend réussir si l'API n'existe pas.
- Pas d'appel réseau bloquant le JavaFX Application Thread.
- Utiliser Task/Service ou mécanisme équivalent et revenir sur le thread JavaFX pour mettre à jour l'UI.
- Aucun secret, mot de passe ou code de suivi dans URL ou logs.
- Pas de persistance locale de credentials.
- Dialogues : Escape, focus, fermeture et retour à l'écran parent.
- Contrôles tactiles et focus visibles, labels accessibles, contrastes suffisants.

## 6. Intégration Backend/API

- [ ] Inventorier les routes réellement présentes dans le code.
- [ ] Documenter méthode, chemin, authentification, rôles, DTO, erreurs, pagination et limites.
- [ ] Comparer chaque action UI aux routes existantes.
- [ ] Identifier les routes manquantes sans inventer de contrat.
- [ ] Créer des DTO client séparés des modèles métier internes.
- [ ] Centraliser URL, client HTTP, session/token et gestion d'erreurs.
- [ ] Définir timeouts et limites de payload.
- [ ] Gérer 400, 401, 403, 404, 409, 413, 415, 429 et 5xx selon les contrats réels.
- [ ] Éviter les retries aveugles sur POST non idempotents.
- [ ] Empêcher doubles soumissions sur les actions sensibles.
- [ ] Ne jamais exposer SQL, stack traces ou chemins privés.

### Authentification et permissions
- [ ] Connecter Login à la vraie route.
- [ ] Gérer session, expiration, invalidation et logout serveur.
- [ ] Charger rôle et identité depuis la réponse authentifiée.
- [ ] Navigation adaptée à Visiteur, Citoyen, Agent, Administrateur.
- [ ] Le contrôle UI n'est qu'une aide : autorisation toujours vérifiée côté Backend.
- [ ] Citoyen : accès à ses propres signalements uniquement.
- [ ] Agent : accès aux données de son Service uniquement.
- [ ] Pas d'inscription publique Agent/Admin.

### Matrice à maintenir
Créer un tableau Écran/Action | Route | Méthode | Auth/Rôle | DTO | État API | Test. Les routes exactes doivent être relevées dans le code Backend et ne doivent jamais être devinées.

## 7. Règles métier critiques à préserver

### Public / création
- [ ] Statuts publics autorisés seulement : VALIDE, AFFECTE, INTERVENTION_PROGRAMMEE, EN_COURS_INTERVENTION, RESOLU.
- [ ] Détails publics sans données personnelles ni code secret.
- [ ] Wizard : Description, Localisation, Questionnaire, Photos, Review, Submission.
- [ ] Parcours anonyme et citoyen authentifié.
- [ ] Code secret anonyme jamais dans URL.
- [ ] Questionnaire versionné, réponses validées Backend.
- [ ] Priorité suggérée distincte de priorité finale.
- [ ] Zone résolue depuis coordonnées, fallback manuel selon règles.
- [ ] Idempotence, pièces jointes et persistance atomique testées ensemble.
- [ ] Historique initial créé dans la transaction.

### Citoyen
- [ ] Données limitées au citoyen connecté.
- [ ] Liaison d'un signalement anonyme via Référence + Code secret.
- [ ] Commentaire, photo, confirmation, retrait et contestation soumis aux permissions.
- [ ] Contestation citoyenne uniquement si le signalement est RESOLU, conformément aux règles.

### Agent / intervention
- [ ] Agent limité à son Service, sans All Reports, Validation Queue ou Assignments Management.
- [ ] Statuts intervention exacts : PLANIFIEE, EN_COURS, TERMINEE, ANNULEE, REPORTEE.
- [ ] Report : motif et nouvelle date, ou absence explicitement déterminée.
- [ ] Annulation : motif obligatoire.
- [ ] Fin : détails/résultat et heure réelle.
- [ ] Photos avant/après et observations.
- [ ] Intervention TERMINEE ne rend jamais automatiquement le signalement RESOLU.
- [ ] Statistiques limitées au Service de l'Agent.

### Administrateur
- [ ] Dashboard synthétique distinct des statistiques globales.
- [ ] Validation Queue = onglet/filtre de All Reports.
- [ ] Validation exige priorité finale ; rejet exige motif ; doublon exige original.
- [ ] Une seule affectation active par signalement.
- [ ] Transfert ferme ancienne affectation, crée nouvelle et préserve historique.
- [ ] Acceptation contestation : justification et retour à VALIDE.
- [ ] Rejet contestation : justification, sans inventer de transition.
- [ ] Un Agent appartient à exactement un Service.
- [ ] Compétences, couvertures et zones suivent les règles documentées.

## 8. Base de données et stockage privé

- [ ] Vérifier DDL MySQL 8.4 contre Classes V14.
- [ ] Vérifier 19 tables, PK/FK, FK composites, index, CHECK, triggers, colonnes générées et procédure.
- [ ] Tester installation vierge et migrations 02/03 dans l'ordre.
- [ ] Documenter version de schéma et stratégie rollback.
- [ ] Rejouer les tests d'intégrité MySQL.
- [ ] Tester unicité affectation/confirmation/contestation pendante.
- [ ] Tester intégrité Signalement/Intervention/PièceJointe/Notification.
- [ ] Tester zones, hiérarchie, coordonnées et anti-auto-référence.
- [ ] Tester staging, manifeste, promotion atomique et réconciliation.
- [ ] Tester crash avant/après commit et commit incertain.
- [ ] Vérifier cohérence fichiers physiques/métadonnées SQL.
- [ ] Vérifier taille, MIME, signature et extension.
- [ ] Vérifier autorisation téléchargement/suppression.
- [ ] Aucun chemin privé exposé.
- [ ] Sauvegarde et restauration testées.
- [ ] Ne jamais migrer une base réelle sans sauvegarde, plan de rollback et autorisation.

## 9. Plan de tests obligatoire

Chaque test doit avoir ID, objectif, préconditions, données, étapes, résultat attendu/réel, environnement, date, commit SHA, statut et preuve. Aucun PASS sans résultat observé.

### Tests unitaires
- [ ] Modèles : invariants, transitions, validations.
- [ ] Services : règles métier, autorisations.
- [ ] Authentification : hash, sessions, expiration.
- [ ] Stockage : validation, manifeste, réconciliation.
- [ ] Transactions : commit, rollback, erreurs.
- [ ] DTO : sérialisation et validation.
- [ ] API client : requêtes, erreurs, timeout.
- [ ] ViewModels/Controllers : états et saisies.

### Tests DAO / SQL
- [ ] CRUD, mapping, jointures héritage.
- [ ] Nullability, enums, valeurs limites.
- [ ] FK, contraintes, triggers, procédures.
- [ ] Transactions multi-DAO et concurrence.
- [ ] DATETIME/LocalDateTime et timezone.
- [ ] Spatial SQL.
- [ ] Toujours sur schéma isolé.

### Tests HTTP
- [ ] Méthodes, Content-Type, JSON invalide, champs absents, payload trop grand.
- [ ] Routes publiques/protégées.
- [ ] Token absent/invalide/expiré/révoqué.
- [ ] Accès inter-rôles, inter-citoyens et inter-services refusé.
- [ ] Codes HTTP conformes au contrat.
- [ ] Idempotence et concurrence.
- [ ] Upload/download et accès privé.
- [ ] Pas de fuite stack trace, SQL, secret ou chemin.

### Tests intégration / E2E
- [ ] JavaFX → HTTP → Service → DAO → MySQL.
- [ ] Création anonyme avec code suivi haché.
- [ ] Création citoyen et ownership dérivé session.
- [ ] Questionnaire versionné.
- [ ] Pièces jointes intégrées à création idempotente.
- [ ] Affectation, intervention, historique.
- [ ] Contestation et décision Admin.
- [ ] Notifications, logout, expiration et reprise réseau.
- [ ] Scénarios complets Visiteur, Citoyen, Agent et Admin.

### Tests JavaFX
- [ ] Chaque écran s'ouvre sans exception.
- [ ] Navigation selon rôle/session.
- [ ] Tous boutons/actions vérifiés.
- [ ] Loading, empty, error, success, forbidden.
- [ ] Pas de blocage du thread UI.
- [ ] Pas de double soumission.
- [ ] Focus initial, Tab, focus visible, raccourcis.
- [ ] Dialogues Escape, focus, fermeture.
- [ ] Contraste, labels, accessibilité.
- [ ] Redimensionnement, petites fenêtres et scaling.
- [ ] Comparaison visuelle avec maquettes.

### Sécurité / robustesse / performance
- [ ] Mots de passe hashés côté Backend.
- [ ] Secrets absents logs/URLs/messages.
- [ ] Autorisation par ressource côté serveur.
- [ ] Protection IDOR.
- [ ] Validation serveur et limites upload.
- [ ] Secrets DB via environnement, jamais versionnés.
- [ ] Dépendances analysées.
- [ ] Temps de réponse, pagination, gros volumes.
- [ ] Photos chargées progressivement.
- [ ] Concurrence, perte réseau, redémarrage et fermeture propre.

## 10. CI et qualité

- [ ] Garder validation PlantUML.
- [ ] Garder validation modèles Java.
- [ ] Garder validation DDL MySQL.
- [ ] Garder tests intégrité MySQL.
- [ ] Garder tests intégration création.
- [ ] Ajouter build JavaFX et tests associés.
- [ ] Ajouter tests API et E2E isolés.
- [ ] Ajouter format/lint si convention choisie.
- [ ] Ajouter scan dépendances et secrets.
- [ ] Vérifier workflows sur push et PR vers test.
- [ ] Produire rapports et artifacts sans secrets.
- [ ] CI verte ne remplace pas recette visuelle/métier.

## 11. Git et PR

- [ ] Développer sur branches dédiées depuis `test`.
- [ ] Un PR par fonctionnalité cohérente.
- [ ] Décrire portée, dépendances, tests, risques et limites.
- [ ] Vérifier le diff avant commit.
- [ ] Ne pas committer secrets, DB locale, logs, caches ou build artifacts.
- [ ] Résoudre conflits sans écraser les travaux existants.
- [ ] Relancer tests après conflits.
- [ ] Ne jamais fusionner une PR Draft.
- [ ] Ne jamais supposer qu'une PR fermée est fusionnée : vérifier `merged`.
- [ ] Après merge, vérifier HEAD, CI et fichiers intégrés.
- [ ] Aucun changement direct sur main sans décision explicite.

Branches proposées : `feature/javafx-shell`, `feature/javafx-auth`, `feature/javafx-public`, `feature/javafx-citizen`, `feature/javafx-agent`, `feature/javafx-admin`, `test/api-contracts`, `fix/<sujet>`, `docs/<sujet>`.

Commits proposés : `feat(ui): add JavaFX shell`, `feat(client): add authenticated HTTP client`, `feat(citizen): implement dashboard`, `test(api): cover anonymous creation`, `docs: update finalization plan`.

## 12. Documentation à livrer

- [ ] README : présentation, prérequis, installation, lancement.
- [ ] Guide configuration locale.
- [ ] Guide JavaFX et Backend.
- [ ] Guide MySQL, migrations, stockage et restauration.
- [ ] Documentation API et DTO.
- [ ] Matrice rôles/permissions.
- [ ] Matrice écrans/routes/rôles/tests.
- [ ] Architecture technique à jour.
- [ ] UML aligné sur le code réel.
- [ ] Guide contribution et conventions Git.
- [ ] Guide tests et fixtures.
- [ ] Guides utilisateur par rôle.
- [ ] Limitations connues, notes de version et procédure livraison.

Ne pas modifier UML pour masquer une divergence. Toute divergence doit être auditée, approuvée et répercutée dans les sources et tests.

## 13. Déploiement et livraison

- [ ] Définir dev, test/staging, production.
- [ ] Externaliser configuration et secrets.
- [ ] Préparer installation vierge et migrations.
- [ ] Configurer stockage privé et permissions système.
- [ ] Définir ports, pare-feu, TLS et exposition Backend.
- [ ] Sauvegarde DB/fichiers, rétention et restauration.
- [ ] Logs, monitoring, alertes et rotation.
- [ ] Package JavaFX pour les OS cibles.
- [ ] Tester installation, mise à jour, désinstallation et lancement.
- [ ] Vérifier runtime JDK/JavaFX.
- [ ] Recette finale sur environnement propre.
- [ ] Tag/version seulement après approbation.

## 14. Registres de suivi

Maintenir une ligne par écran/fonctionnalité avec colonnes :
`ID | Domaine | Livrable | Spec | HTML | Audit | Validation visuelle | JavaFX | API | Tests | Statut | Preuve SHA/PR`.

Statuts : `À faire`, `En cours`, `Bloqué`, `À revoir`, `Validé`. Un statut Validé exige une preuve.

Registre de risques : API manquante, divergence UML/code, permissions, transactions/idempotence, stockage, dépendances PR, compatibilité JavaFX, tests non exécutés, déploiement.

Registre de décisions : ID, date, contexte, options, décision approuvée, impact, fichiers et responsable. Une hypothèse ne devient pas une exigence sans validation.

## 15. Jalons

| Jalon | Livrable | Critère de sortie |
|---|---|---|
| M0 Baseline | état dépôt/PR | branches, PR, build et inventaire vérifiés |
| M1 Interfaces | maquettes classées | sources copiées et SHA vérifiés |
| M2 JavaFX foundation | shell, thème, navigation | app lance et navigue |
| M3 API client | HTTP/session/erreurs | appels réels testés |
| M4 Public | parcours visiteur | recette validée |
| M5 Citizen | espace citoyen | permissions/actions validées |
| M6 Agent | espace agent | périmètre Service validé |
| M7 Admin | espace admin | gestion/permissions validées |
| M8 Integration | flux complets | E2E et transactions PASS |
| M9 Hardening | sécurité/robustesse/performance | tests critiques PASS |
| M10 Delivery | package/docs | installation et recette PASS |

## 16. Première séquence de travail

- [ ] Vérifier les dossiers Interface et les SHA des copies.
- [ ] Terminer l'inventaire : généré, audité, corrigé, visuellement validé.
- [ ] Examiner PR #29 et décider de la reprise du code Login JavaFX.
- [ ] Revoir PR #28, ses dépendances et tests, sans modifier son statut Draft.
- [ ] Lire packages Java et UML pour figer l'architecture JavaFX.
- [ ] Auditer pom.xml et créer une branche JavaFX foundation.
- [ ] Construire la matrice API ↔ écrans ↔ rôles ↔ tests.
- [ ] Commencer par Shell partagé puis Connexion.
- [ ] Continuer espace par espace, avec tests et PR dédiés.

## 17. Critère de clôture finale

La clôture exige une revue approuvée contenant :
- commit final de test et version/tag ;
- PR fusionnées et PR restantes ;
- couverture des écrans ;
- résultats CI, tests unitaires, SQL, HTTP et E2E ;
- preuves des parcours par rôle ;
- limitations non résolues ;
- procédure installation/lancement ;
- sauvegarde/restauration testée ;
- confirmation qu'aucun secret ni fichier local sensible n'est versionné.

**Règle finale :** une tâche n'est terminée que lorsque son comportement est testé, son résultat vérifiable et ses dépendances intégrées proprement.
