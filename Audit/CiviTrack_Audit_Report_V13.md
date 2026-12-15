# CiviTrack — Décisions finales de cohérence UML V13

Date : 12 décembre 2026
Branche : `civitrack-architecture-audit-v11`

## 1. Décisions prises pour fermer les ambiguïtés V12

### Q01 — Sémantique de l'anonymat
**Décision :** l'anonymat décrit le mode de création initial, pas l'état actuel du rattachement.

- L'attribut `Signalement.anonyme` est renommé `creeAnonymement`.
- Il reste vrai après qu'un citoyen rattache ultérieurement le signalement à son compte.
- Le rattachement ajoute le propriétaire Citoyen sans effacer la provenance de création.
- Le code de suivi reste l'empreinte d'accès anonyme ; une fois le signalement lié, l'accès du propriétaire authentifié passe par authentification et autorisation.
- `codeSuivi` reste facultatif et n'est présent que pour les signalements créés anonymement.

Source corrigée : `CiviTrack_Diagramme_Classes_V12.puml`.

### Q02 — Portée de UC10
**Décision :** UC10 est explicitement réservé à la vérification du suivi anonyme.

- UC10 devient « Vérifier la référence et le code de suivi anonyme ».
- UC09 (suivre un signalement anonyme) inclut UC10.
- UC16 (lier un signalement créé anonymement à son compte) inclut UC10.
- Les signalements créés avec un compte sont consultés via authentification et contrôle de propriété ; ils n'exigent pas de codeSuivi.
- L'autorisation est vérifiée côté Backend dans l'architecture cible.

Source corrigée : `CiviTrack_Use_Case_Diagramme_General_V11.puml).

### Q03 — Administrateur central unique
**Décision :** dans le périmètre du prototype, un seul compte possède le rôle Administrateur central.

- Cette unicité est une contrainte métier de configuration/données.
- L'héritage UML Administrateur reste générique ; il ne garantit pas à lui seul l'unicité.
- Seul ce compte peut effectuer UC48 et décider le passage à RESOLU, traiter les contestations et effectuer les décisions administratives centrales.
- Les agents peuvent gérer les interventions autorisées mais ne peuvent jamais décider RESOLU.

La contrainte est maintenue dans les notes du diagramme de classes et du Use Case ; aucune cardinalité artificielle n'est ajoutée à l'héritage.

## 2. Cohérence obtenue après décisions

- Use Case, Classes et Control Flow distinguent maintenant explicitement création anonyme et création avec compte.
- Le code de suivi est facultatif, indépendant de idOperation et stocké uniquement sous forme d'empreinte SHA-256.
- Le rattachement d'un signalement anonyme n'efface pas le mode de création initial.
- Le contrôle d'accès anonyme et l'accès d'un compte authentifié sont deux chemins différents.
- La résolution reste une décision administrative distincte de la fin d'intervention.
- La contestation acceptée conserve RESOLU → VALIDE, clôture l'affectation active puis crée une nouvelle affectation.
- Aucun statut REOUVERT n'est ajouté.
- L'architecture reste une cible Client JavaFX → Backend Java/API HTTPS → MySQL et stockage privés, non une implémentation constatée.

## 3. État des livrables de travail

- `CiviTrack_Architecture_V1.puml`
- `CiviTrack_Diagramme_Classes_V12.puml`
- `CiviTrack_Use_Case_Diagramme_General_V11.puml`
- `CiviTrack_Control_Flow_V10.puml` (inchangé)
- `CiviTrack_Audit_Report_V11.md`
- `CiviTrack_Audit_Report_V12.md`
- `CiviTrack_Audit_Report_V13.md` (présent rapport)

## 4. Contrôles et limites

Contrôles effectués :
- fichiers source récupérés depuis GitHub ;
- blocs `@startuml` / `@enduml` comptés pour les nouvelles sources ;
- cohérence textuelle des règles d'anonymat, UC10, idOperation et statut RESOLU revue.

Non effectués :
- compilation PlantUML avec le moteur cible ;
- export SVG/PNG et inspection visuelle ;
- revue ergonomique de la disposition des diagrammes ;
- tests d'intégration Java, SQL, JDBC, sécurité, fichiers ou concurrence.

## 5. Statut de sortie

Les ambiguïtés métier Q01–Q03 sont désormais tranchées au niveau conception et intégrées dans des sources révisées. Le dossier UML n'est toutefois pas déclaré « validé final » tant que les sources révisées n'ont pas été compilées et inspectées visuellement.

Le développement Java n'a pas commencé et reste hors périmètre de cet audit.
