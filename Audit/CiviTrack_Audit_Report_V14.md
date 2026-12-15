# CiviTrack — Audit statique des sources UML V14

Date : 12 décembre 2026
Branche : `civitrack-architecture-audit-v11`

## 1. Contrôle effectué

Les quatre sources de travail ont été récupérées depuis la branche GitHub :
- Architecture cible V1
- Diagramme de classes V12
- Use Case V11
- Control Flow V10 (trois blocs PlantUML)

Contrôles statiques réalisés :
- comptage des blocs `@startuml` et `@enduml` ;
- équilibre des accolades dans les sources ;
- vérification des références aux attributs et règles d'anonymat ;
- vérification textuelle des règles UC09/UC10/UC16 ;
- vérification des règles de statut RESOLU et des rôles ;
- contrôle des références d'architecture et des couches.

Résultats structurels observés avant les corrections de métadonnées :
- Architecture : 1 bloc start/end, accolades équilibrées.
- Classes : 1 bloc start/end, accolades équilibrées.
- Use Case : 1 bloc start/end, accolades équilibrées.
- Control Flow : 3 blocs start/end, accolades équilibrées.
Ces contrôles ne remplacent pas le parseur PlantUML.

## 2. Corrections de cohérence / lisibilité appliquées

### V14-C01 — Identifiant de version obsolète dans le Class Diagram
Le fichier de classes V12 conservait dans son titre la mention « version consolidée V10 ».
Correction : nouvelle source `CiviTrack_Diagramme_Classes_V13.puml` avec un titre cohérent avec la révision.

### V14-C02 — Identifiant de version obsolète dans le Use Case
Le fichier Use Case V11 conservait l'identifiant interne `@startuml CiviTrack_Use_Case_General_V10`.
Correction : nouvelle source `CiviTrack_Use_Case_Diagramme_General_V12.puml` avec identifiant V12.

### V14-C03 — Frontière API absente explicitement du Control Flow
L'Architecture V1 décrit JavaFX → API Backend HTTPS → Services métier, tandis que le Control Flow représente directement Controller → Service.
Cette représentation pouvait être interprétée comme un appel local direct contredisant l'architecture cible.
Correction : nouvelle source `CiviTrack_Control_Flow_V11.puml` ajoutant une note explicite : les appels Controller → Service sont une abstraction des requêtes HTTPS via l'API Backend ; les Services/DAO/JDBC et la gestion des fichiers sont côté serveur. Les détails HTTP restent volontairement abstraits.

## 3. Cohérence métier confirmée par inspection source

- Le code de suivi anonyme est généré côté client et transmis au Backend ; seule l'empreinte SHA-256 est persistée.
- `idOperation` reste indépendant du code secret et sert à l'idempotence.
- Les signalements créés avec compte reposent sur authentification + autorisation du propriétaire.
- `creeAnonymement` conserve la provenance initiale même après rattachement.
- UC10 vérifie référence + code de suivi anonyme ; UC09 et UC16 l'incluent.
- Seul l'Administrateur central décide RESOLU après examen ; Agent termine l'intervention sans résoudre le signalement.
- Contestation acceptée : RESOLU → VALIDE, fermeture de l'affectation active puis nouvelle affectation.
- Aucun statut REOUVERT n'est introduit.
- La réconciliation conserve les fichiers/manifeste en cas de résultat SQL ou filesystem incertain et utilise la même session MySQL pour GET_LOCK / lecture / RELEASE_LOCK.

## 4. Compilation et rendu : blocage environnemental

La compilation PlantUML et l'export SVG/PNG n'ont pas pu être exécutés dans cet environnement :
- Java et Graphviz `dot` sont présents ;
- aucun exécutable PlantUML ni JAR PlantUML n'est installé ;
- l'accès réseau du conteneur de travail ne permet pas de récupérer le JAR ;
- le téléchargement du JAR via les sources publiques n'a pas abouti.

En conséquence :
- aucune erreur de compilation ne peut être affirmée ;
- aucune réussite de compilation ne peut être affirmée ;
- aucune inspection visuelle SVG/PNG n'a été réalisée.

Le dossier reste donc en statut « revue statique effectuée, compilation/rendu à faire », et non « UML final validé ».

## 5. Livrables actualisés sur la branche

- `CiviTrack_Architecture_V1.puml`
- `CiviTrack_Diagramme_Classes_V13.puml`
- `CiviTrack_Use_Case_Diagramme_General_V12.puml`
- `CiviTrack_Control_Flow_V11.puml`
- Rapports V11, V12, V13 et présent rapport V14.

Les versions précédentes restent présentes pour traçabilité ; les versions listées ci-dessus sont les candidates les plus récentes à compiler et inspecter.

## 6. Conclusion

L'audit statique a identifié et corrigé les métadonnées de version obsolètes et a rendu explicite l'abstraction API dans le Control Flow. Les règles métier centrales restent cohérentes entre les diagrammes.

La prochaine validation bloquante est l'exécution du moteur PlantUML sur les quatre sources candidates et l'inspection des rendus. Aucun changement n'a été fait sur `main`; le développement Java n'a pas commencé.
