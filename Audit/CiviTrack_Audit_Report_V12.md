# CiviTrack — Audit transversal UML V12

Date : 12 décembre 2026
Branche : `civitrack-architecture-audit-v11`
Base analysée : sources V10 de `main` + architecture cible V1 de la branche V11.

## 1. Périmètre réellement examiné

- `CiviTrack_Use_Case_Diagramme_General_V10.puml`
- `CiviTrack_Diagramme_Classes_V10.puml`
- `CiviTrack_Control_Flow_V10.puml` (V6_1 création, V6_2 annulation, V6_3 réconciliation)
- `CiviTrack_Architecture_V1.puml`
- Rapports d'audit V10 et V11.

Ce contrôle est un audit de cohérence de conception UML. Il ne constitue pas une validation de code Java, de schéma SQL ou de déploiement.

## 2. Cohérence transversale confirmée

### Architecture ↔ Use Case
- Le client JavaFX porte les interactions utilisateur et l'affichage.
- Les notifications email/SMS sont des services externes déclenchés par les services métier.
- OpenStreetMap est consommé côté client pour l'affichage cartographique, cohérent avec la note Leaflet/WebView du Use Case.
- L'architecture cible place l'authentification et l'autorisation au Backend, cohérent avec les restrictions de rôle décrites dans les cas d'utilisation.

### Use Case ↔ Classes
- Les rôles Citoyen, Administrateur et Agent sont représentés par la hiérarchie Utilisateur → Employe → Administrateur/Agent et Utilisateur → Citoyen.
- Les cas de contestation, confirmation, commentaire, pièce jointe, affectation, intervention et notification disposent de classes correspondantes.
- La décision RESOLU reste distincte de la fin d'une Intervention et réservée à l'Administrateur central.
- Le traitement d'une contestation acceptée conserve la transition RESOLU → VALIDE, clôture l'affectation active et passe par une nouvelle affectation. Aucun statut REOUVERT n'est introduit.

### Classes ↔ Control Flow
- idOperation est une UUID d'idempotence et possède une contrainte d'unicité dans le modèle.
- Le code anonyme est généré indépendamment de idOperation ; seule son empreinte SHA-256 est persistée.
- Les statuts initiaux, l'historique, les affectations et les pièces jointes du scénario de création sont représentés dans le modèle.
- Le Control Flow sépare le COMMIT SQL de la promotion des fichiers et prévoit une réconciliation après crash ou résultat incertain.
- Le verrou MySQL de session est conservé sur la même connexion physique pour les opérations décisives de création/réconciliation, selon les hypothèses de conception documentées.

## 3. Correction de cohérence appliquée

### V12-C01 — Optionalité de codeSuivi
**Constat :** le Control Flow V10 ne génère et ne transmet un codeSuivi que pour un signalement anonyme. Pour un signalement créé par un compte, l'accès au dossier repose sur l'authentification et l'autorisation du propriétaire. Or, dans le diagramme de classes V10, `Signalement.codeSuivi` était obligatoire.

**Correction :** création de `CiviTrack_Diagramme_Classes_V11.puml` avec `codeSuivi: String [0..1]`, précisant qu'il s'agit de l'empreinte SHA-256 présente uniquement pour une création anonyme. La contrainte métier a été alignée.

**Statut :** correction ajoutée sur la branche d'audit ; à confirmer par compilation PlantUML et revue visuelle.

## 4. Clarifications métier à inscrire avant gel UML

### V12-Q01 — Sens de l'attribut anonyme après rattachement
Le Use Case UC16 permet de lier un signalement anonyme à un compte. Le modèle contient simultanément `Signalement.anonyme` et une association facultative vers `Citoyen`. Il faut fixer la sémantique :
- soit `anonyme` décrit le mode de création et reste vrai après rattachement ;
- soit il décrit l'état actuel de rattachement et devient faux après liaison.

Recommandation de cohérence : conserver l'information de provenance (« créé anonymement ») indépendamment du propriétaire actuel, afin de ne pas perdre l'historique du mode de création. Le nom `anonyme` pourrait alors être remplacé par `creeAnonymement` si cette interprétation est retenue.

### V12-Q02 — Définition du contrôle UC10
UC09 (suivi anonyme) et UC16 (rattachement au compte) incluent UC10 (« vérifier les identifiants de suivi »). La règle métier doit préciser que la vérification anonyme porte sur référence + code secret, tandis qu'un utilisateur authentifié qui consulte ses propres signalements passe par authentification + contrôle de propriété. UC10 ne doit pas être interprété comme exigeant un codeSuivi pour les dossiers créés avec un compte.

### V12-Q03 — Portée de l'Administrateur central unique
Le diagramme indique un seul Administrateur central dans le prototype. Cette règle doit rester une contrainte de déploiement/configuration ou de données, pas une conséquence automatique de l'héritage UML. Les opérations UC48, contestation et décision RESOLU doivent cibler ce rôle central.

## 5. Points validés au niveau conception

- UC04 inclut UC08 ; les comportements facultatifs restent en extend.
- UC48 inclut UC47 et reste réservé à l'Administrateur central.
- UC39 inclut l'enregistrement des travaux ; terminer une intervention ne résout pas automatiquement le signalement.
- Les multiplicités principales des pièces jointes, interventions, affectations, historiques, notifications et zones sont cohérentes avec les scénarios décrits, sous réserve des règles métier explicites du diagramme.
- L'héritage conserve trois niveaux maximum : Utilisateur → Employe → Administrateur/Agent.
- Les statuts et la contestation restent cohérents entre Use Case, classes et séquences.
- Aucun REOUVERT n'est ajouté.

## 6. Limites et validations restantes

Non effectués :
- compilation PlantUML des quatre diagrammes ;
- génération SVG/PNG et inspection visuelle ;
- validation de syntaxe/rendu sur la version PlantUML cible ;
- tests Java, MySQL, JDBC, stockage ou concurrence ;
- validation du schéma relationnel SQL.

La vérification structurelle des fichiers source ne garantit pas à elle seule qu'ils compilent ou que le rendu soit lisible. Ces contrôles doivent être réalisés avant de déclarer le dossier UML final.

## 7. État global

- Use Case : V10 auditée au niveau source.
- Control Flow : V10 auditée au niveau source.
- Architecture cible : V1 définie, non présentée comme architecture déjà implémentée.
- Diagramme de classes : correction d'optionalité ajoutée en V11.
- Clarifications métier : Q01 à Q03 ouvertes.
- Coding : non commencé, hors périmètre de cette étape.

Conclusion : le modèle est largement cohérent sur les règles métier centrales, mais le dossier ne doit pas encore être déclaré « UML final validé ». Les trois clarifications métier et la compilation/rendu PlantUML restent nécessaires.
