# CiviTrack — Audit et corrections PlantUML V10

Date : 12 décembre 2026
Base de travail : branche civitrack-puml-v10-audit, créée à partir de civitrack-puml-v9-review.
Périmètre : les trois sources PlantUML du dépôt. Aucun code Java, schéma SQL, fichier de configuration ou déploiement n'était fourni dans la branche principale.

## 1. Livrables V10

- CiviTrack_Use_Case_Diagramme_General_V10.puml
- CiviTrack_Diagramme_Classes_V10.puml
- CiviTrack_Control_Flow_V10.puml — contient V6_1, V6_2 et V6_3 ; aucune source Sequence séparée n'existe dans le dépôt.

Les sources V8 et V9 sont conservées. La branche main n'a pas été modifiée.

## 2. Corrections effectuées

### Use Case
- UC04 → UC08 est classé dans INCLUDE, et non EXTEND.
- Les comportements optionnels restent dans EXTEND : photos, filtres, commentaires, confirmations, contestation, photos après intervention, email et SMS.
- UC48 reste réservé à l'Administrateur central et inclut UC47, l'examen du résultat d'intervention.
- La contestation acceptée précise RESOLU → VALIDE, clôture de l'affectation active, création d'une nouvelle affectation, conservation par défaut de la priorité et transaction atomique avec l'historique.
- Aucun statut REOUVERT n'a été ajouté.

### Diagramme de classes
- Correction de la multiplicité Service–Employe : Service 0..1 — 0..* Employe. Un employé dépend de zéro ou un Service au niveau générique ; un Service peut regrouper plusieurs employés. La règle métier précise Agent = exactement un Service et Administrateur = zéro ou un.
- Conservation de HistoriqueStatut.ancienStatut [0..1], de l'unicité de idOperation et de reference.
- codeSuivi est décrit comme empreinte SHA-256, jamais comme code en clair.
- Ajout d'une synthèse des transitions : EN_ATTENTE_VALIDATION vers VALIDE/REJETE/DOUBLON ; VALIDE vers AFFECTE_AU_SERVICE_COMPETENT ; affectation vers programmation ; programmation vers intervention ; décision RESOLU réservée à l'Administrateur ; contestation acceptée RESOLU vers VALIDE. Aucun REOUVERT.
- Hiérarchie conservée : Utilisateur → Employe → Administrateur/Agent, et Utilisateur → Citoyen. Profondeur maximale : trois niveaux, pas cinq.

### Control Flow V6_1 / V6_2 / V6_3
- Suppression de la contradiction V9 entre code CSPRNG indépendant et HMAC dérivé de idOperation.
- Pour un signalement anonyme, le client JavaFX génère une fois un code avec SecureRandom, indépendant de idOperation ; le client conserve le code et renvoie le même code avec le même idOperation lors des retries. Le Service stocke uniquement SHA-256(code normalisé).
- Le rejeu anonyme vérifie l'empreinte du code fourni avant de confirmer l'accès. Un compte doit passer une vérification d'authentification et d'autorisation. Aucun code en clair n'est récupéré depuis la base ou retourné depuis un hash.
- Exigences ajoutées : comparaison en temps constant et transport TLS.
- Si le client perd le code après un COMMIT réussi, l'empreinte seule ne permet pas de le restituer. Une rotation exige une vérification indépendante du propriétaire ; aucun parcours anonyme de récupération n'est prétendu implémenté.
- V6_3 est réorganisé sans break : refus/erreur GET_LOCK, échec de connexion, erreur SQL, métadonnées incohérentes et échec de déplacement conservent les fichiers/manifeste et suivent les chemins de libération des verrous.
- La connexion JDBC de reconciliation est dédiée. GET_LOCK, lectures SQL et RELEASE_LOCK utilisent la même session. Une libération/fermeture incertaine invalide la connexion, jamais de retour au pool.
- Le manifeste n'est supprimé qu'après nettoyage/promotion confirmé. Pièce jointe manquante ou déplacement incertain : manifeste conservé.
- Les branches COMMIT et annulation explicitent l'invalidation d'une connexion lorsque le verrou de session ne peut pas être libéré.

## 3. Points restant ouverts

1. Récupération du code anonyme perdu : le client doit conserver le code jusqu'à confirmation. Si le code est perdu après un COMMIT, le hash ne permet pas de le reconstruire. Il faut une rotation fondée sur une preuve indépendante de propriété, ou accepter qu'un dossier anonyme dont le code est perdu ne puisse pas être récupéré.
2. Architecture réelle : vérifier si JavaFX accède directement à MySQL ou passe par un Backend distinct. Le diagramme montre un Service, mais ne prouve pas où il s'exécute.
3. Transport : confirmer TLS et les paramètres JDBC.
4. Sécurité du code : implémenter SecureRandom, normalisation Base32, absence de journaux en clair et comparaison constante. Aucun code Java n'a été fourni pour le vérifier.
5. MySQL : confirmer version, base primaire, comportement de GET_LOCK, session-affinité du pool/proxy et comportement de abort()/déconnexion.
6. Filesystem : préciser le verrou fichier, l'écriture atomique/durable du manifeste, les permissions, la sécurité des chemins et le comportement en cas de panne disque.
7. Timing : lease, heartbeat, fréquence de reconciliation et timeouts transaction/COMMIT restent à définir à partir de mesures et de la configuration réelle. Aucun chiffre arbitraire n'a été introduit.
8. Persistance : vérifier contraintes SQL uniques, clés étrangères, transactions et cohérence Signalement/HistoriqueStatut/Affectation/PieceJointe.
9. Autorisation : tester que seul l'Administrateur central décide RESOLU, que l'Agent ne peut jamais le faire, et que décision et historique sont atomiques.
10. Intégrations : Email, SMS et OpenStreetMap sont des intégrations représentées ; le dépôt ne prouve pas leur implémentation.

## 4. Vérifications effectuées

- Vérification des trois sources V10 et de leurs identifiants.
- Diagramme de classes : 17 classes, 2 interfaces et 11 énumérations détectées dans la source.
- Control Flow : 3 blocs @startuml et 3 blocs @enduml ; fragments combinés équilibrés séparément pour V6_1 (50), V6_2 (5) et V6_3 (17). V6_3 ne contient plus de fragment break.
- Contrôle ciblé : absence de HMAC dérivé de idOperation, absence de retour du code en clair lors d'un rejeu, UC04 → UC08 include, multiplicité Service–Employe corrigée et vérification en temps constant du code.
- Les originaux V8/V9 et main n'ont pas été modifiés.

## 5. Vérifications non effectuées

- Compilation PlantUML : non effectuée. L'environnement ne contient pas PlantUML ni son JAR ; aucune compilation réussie n'est revendiquée.
- Rendu SVG/PNG et inspection visuelle : non effectués. Aucun rendu n'est livré ni présenté comme vérifié.
- Tests Java/MySQL/filesystem : non effectués. Les sources d'implémentation et l'environnement de déploiement ne sont pas présents.

Conclusion : V10 corrige les contradictions et défauts de conception identifiables dans les sources PlantUML, mais ne peut pas être qualifiée de version finale validée avant compilation/rendu PlantUML et vérification des points d'implémentation ci-dessus.