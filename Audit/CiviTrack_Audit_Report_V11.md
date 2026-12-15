# CiviTrack — Audit architecture et points ouverts V11

Date : 12 décembre 2026
Base : main après merge V10 (3ab8610adfa363e66c24a55f98f7e79cc9e31ec5).
Branche de travail : civitrack-architecture-audit-v11.

## 1. Résultat de l'inspection du dépôt

L'arbre complet de main a été inspecté. Il contient les sources PlantUML V8, V9, V10, le rapport V10 et un README minimal. Il ne contient pas de code Java, de build Maven/Gradle, de schéma SQL, de configuration JDBC, de tests ou de configuration de déploiement.

Conclusion : l'architecture réellement implémentée ne peut pas être déterminée depuis ce dépôt. Aucun test d'implémentation n'est revendiqué.

## 2. Décision de conception retenue

En l'absence d'une architecture existante vérifiable, la cible de conception est une architecture Client–Serveur à trois couches :

1. Client JavaFX : vues, contrôleurs, validation ergonomique et conservation locale temporaire du code anonyme et de l'idOperation pour les retries.
2. Backend Java : API HTTPS/TLS, authentification, autorisation, services métier, transactions, DAO/JDBC et gestion des pièces jointes.
3. Infrastructure privée : MySQL primaire et stockage de fichiers accessibles uniquement par le Backend.

Le client JavaFX est une zone non fiable. Il ne contient aucun identifiant MySQL, secret serveur ni règle d'autorisation décisive. Le Backend constitue la frontière de sécurité.

Cette décision décrit l'architecture cible à implémenter ; elle ne prétend pas que le Backend existe déjà. Le nouveau diagramme CiviTrack_Architecture_V1.puml la représente.

## 3. Décisions de conception fermées

### Code de suivi anonyme
- 100 bits d'entropie, générés par CSPRNG ; représentation Base32 de 20 caractères.
- Le client conserve le code en attente avant l'envoi et renvoie exactement le même code avec le même UUID idOperation lors des retries.
- Le Backend normalise le code, calcule SHA-256 et ne conserve que l'empreinte.
- Comparaison en temps constant ; aucune journalisation du code en clair.
- idOperation est une clé d'idempotence, pas un secret.
- Après perte du code par le citoyen, le hash ne permet pas de le reconstruire. Le parcours normal doit donc afficher le code et demander au citoyen de le sauvegarder. Une récupération ultérieure n'est permise qu'avec une preuve indépendante de propriété. Sans preuve, le dossier anonyme reste inaccessible.

### Autorisation
- Toutes les actions sensibles sont autorisées côté Backend, jamais sur la seule base de l'interface JavaFX.
- Seul l'Administrateur central peut décider le passage à RESOLU.
- Un Agent peut terminer une Intervention mais ne peut pas résoudre le Signalement.
- Le changement de statut et l'insertion de HistoriqueStatut doivent être atomiques.

### Transactions et fichiers
- Maintenir la stratégie de verrou MySQL de session pour coordonner création et réconciliation, sous réserve de validation avec la version MySQL et le pool réellement déployés.
- GET_LOCK, lectures décisives et RELEASE_LOCK doivent utiliser la même session physique.
- Une connexion dont la libération du verrou est incertaine est invalidée et ne retourne pas au pool.
- Le manifeste est durable et écrit atomiquement ; ne supprimer un manifeste qu'après nettoyage confirmé.
- En cas d'erreur SQL, métadonnées ambiguës ou déplacement incertain, conserver les éléments et réessayer la réconciliation.
- La base primaire est la source de vérité.

### Paramètres dépendant de l'environnement
Aucune valeur arbitraire n'est fixée pour lease, heartbeat, fréquence de réconciliation ou timeouts. Ces paramètres seront déterminés après choix de la version MySQL, du pool, du stockage et mesures de latence/panne.

## 4. Questions d'implémentation non vérifiables sans code

Les points suivants sont désormais des critères d'acceptation, mais ne peuvent pas être marqués corrigés sans sources et tests :

1. Backend réellement présent et déployé ; JavaFX communique uniquement via API TLS.
2. Aucun secret DB/serveur dans le client ; comptes MySQL à privilèges minimaux.
3. Authentification et autorisation serveur sur chaque endpoint ; refus explicite Agent vers résolution.
4. Implémentation CSPRNG/Base32/SHA-256/constant-time compare et absence de code en clair dans logs, crash reports et DB.
5. Idempotence correcte en cas de double clic, timeout, perte de réponse après COMMIT et retry.
6. Unicité SQL de idOperation, intégrité référentielle et transactions cohérentes.
7. Version MySQL, sémantique de GET_LOCK, session-affinité JDBC/pool/proxy, invalidation réelle des connexions.
8. Atomicité/durabilité du manifeste, permissions, canonicalisation des chemins, verrouillage du filesystem et récupération après crash.
9. Tests de panne et de concurrence : crash avant/après COMMIT, déconnexion DB, verrou indisponible, fichier manquant, déplacement partiel, deux workers de réconciliation.
10. Configuration effective de TLS, email, SMS, OpenStreetMap et stockage.

## 5. Fichiers minimaux requis pour terminer l'audit d'implémentation

Fournir le projet source ou, si l'upload complet est impossible :
- fichier de build (pom.xml ou build.gradle) ;
- classe de démarrage et configuration de l'application ;
- classe de connexion DB / configuration du DataSource ;
- SignalementController, SignalementService, DAO concernés ;
- service de pièces jointes et code de réconciliation ;
- scripts SQL de création des tables et contraintes ;
- configuration de déploiement expurgée de tous les mots de passe, tokens et secrets.

Ne jamais partager de secrets réels. Les valeurs sensibles doivent être remplacées par des placeholders.

## 6. Statut de validation

- Architecture cible : définie dans ce rapport et le diagramme V1.
- Décisions de conception ci-dessus : fermées.
- Architecture réellement déployée : inconnue, non vérifiable.
- Implémentation Java/MySQL/filesystem : non auditée faute de code.
- Compilation PlantUML, rendu SVG/PNG et inspection visuelle : toujours à effectuer dans un environnement disposant de PlantUML.
- Tests d'intégration, sécurité, concurrence et reprise après panne : non effectués.

La V10 reste intacte et historique. V11 ajoute une architecture cible explicite sans prétendre valider une implémentation absente du dépôt.
